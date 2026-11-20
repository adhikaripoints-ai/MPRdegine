import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldAlert,
  Wallet,
  Users,
  Activity,
  Ban,
  ShieldOff,
  UserX,
  CheckCircle2,
  Crown,
  Trash2,
  Search,
  IndianRupee,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';
import {
  useAuth,
  UserProfileDoc,
  SubscriptionHistoryDoc,
  WalletTransactionDoc,
  AccountStatus,
} from '../contexts/AuthContext';
import { useLanguage, pickText } from '../i18n/LanguageContext';

export const AdminPanelModal: React.FC = () => {
  const { lang } = useLanguage();
  const { isAdmin, firebaseUser, isAdminPanelOpen, closeAdminPanel } = useAuth();

  const [activeTab, setActiveTab] = useState<'wallet' | 'users' | 'subscriptions'>('wallet');
  const [usersList, setUsersList] = useState<UserProfileDoc[]>([]);
  const [subsList, setSubsList] = useState<SubscriptionHistoryDoc[]>([]);
  const [walletList, setWalletList] = useState<WalletTransactionDoc[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus | 'pro'>('all');
  const [actionTargetUid, setActionTargetUid] = useState<string | null>(null);
  const [moderationReason, setModerationReason] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdminPanelOpen || !isAdmin) return;

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), orderBy('createdAt', 'desc')),
      (snap) => {
        setUsersList(snap.docs.map((d) => d.data() as UserProfileDoc));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    );

    const unsubSubs = onSnapshot(
      query(collection(db, 'subscriptions'), orderBy('createdAt', 'desc')),
      (snap) => {
        setSubsList(snap.docs.map((d) => d.data() as SubscriptionHistoryDoc));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'subscriptions')
    );

    const unsubWallet = onSnapshot(
      query(collection(db, 'wallet_transactions'), orderBy('createdAt', 'desc')),
      (snap) => {
        setWalletList(snap.docs.map((d) => d.data() as WalletTransactionDoc));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'wallet_transactions')
    );

    return () => {
      unsubUsers();
      unsubSubs();
      unsubWallet();
    };
  }, [isAdminPanelOpen, isAdmin]);

  const walletStats = useMemo(() => {
    let totalCredits = 0;
    let totalDebits = 0;
    for (const tx of walletList) {
      if (tx.status === 'refunded') continue;
      if (tx.type === 'credit') totalCredits += tx.amountInr || 0;
      if (tx.type === 'debit') totalDebits += tx.amountInr || 0;
    }
    return {
      totalCredits,
      totalDebits,
      balance: Math.max(0, totalCredits - totalDebits),
      activeProUsers: usersList.filter(
        (u) => u.plan !== 'free' && u.planExpiresAt > Date.now() && u.status === 'active'
      ).length,
      liveInitiated: subsList.filter((s) => s.status === 'initiated').length,
    };
  }, [walletList, usersList, subsList]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return usersList.filter((u) => {
      const matchesSearch =
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (statusFilter === 'all') return true;
      if (statusFilter === 'pro') return u.plan !== 'free' && u.planExpiresAt > Date.now();
      return u.status === statusFilter;
    });
  }, [usersList, searchTerm, statusFilter]);

  if (!isAdminPanelOpen || !isAdmin) return null;

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleModerateUser = async (
    targetUser: UserProfileDoc,
    newStatus: AccountStatus,
    defaultReason: string
  ) => {
    if (targetUser.uid === firebaseUser?.uid && newStatus !== 'active') {
      notify('You cannot ban, block, or kick your own active Admin account.');
      return;
    }
    setBusyId(targetUser.uid);
    const reasonText =
      actionTargetUid === targetUser.uid && moderationReason.trim()
        ? moderationReason.trim().slice(0, 300)
        : newStatus === 'active'
        ? ''
        : defaultReason;

    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        status: newStatus,
        banReason: reasonText,
        updatedAt: serverTimestamp(),
      });
      setActionTargetUid(null);
      setModerationReason('');
      notify(`${targetUser.email} status updated to ${newStatus.toUpperCase()}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (targetUser: UserProfileDoc) => {
    if (targetUser.uid === firebaseUser?.uid) {
      notify('Cannot delete your own Admin record.');
      return;
    }
    setBusyId(targetUser.uid);
    try {
      await deleteDoc(doc(db, 'users', targetUser.uid));
      notify(`Removed user record for ${targetUser.email}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${targetUser.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminGrantOrRevokePro = async (targetUser: UserProfileDoc, grant: boolean) => {
    setBusyId(targetUser.uid);
    try {
      if (grant) {
        const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
        await updateDoc(doc(db, 'users', targetUser.uid), {
          plan: 'pro_monthly',
          planExpiresAt: expiresAt,
          activeSubId: `admin_grant_${Date.now()}`,
          updatedAt: serverTimestamp(),
        });
        notify(`Granted 30-day Pro access to ${targetUser.email}`);
      } else {
        await updateDoc(doc(db, 'users', targetUser.uid), {
          plan: 'free',
          planExpiresAt: 0,
          activeSubId: '',
          updatedAt: serverTimestamp(),
        });
        notify(`Reverted ${targetUser.email} to Free plan`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRecordWalletPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0 || amount > 100000 || !firebaseUser) {
      notify('Enter a valid amount between ₹1 and ₹100,000.');
      return;
    }
    const txId = `tx_payout_${Date.now()}`;
    try {
      await setDoc(doc(db, 'wallet_transactions', txId), {
        txId,
        subscriptionId: `payout_${Date.now()}`,
        userId: firebaseUser.uid,
        userEmail: firebaseUser.email || 'admin@bharatdesign.in',
        userName: 'Admin Withdrawal',
        planId: 'wallet_adjustment',
        type: 'debit',
        amountInr: amount,
        razorpayPaymentId: 'admin_settlement',
        status: 'settled',
        note: (payoutNote.trim() || 'Admin wallet settlement / withdrawal').slice(0, 200),
        createdAt: serverTimestamp(),
      });
      setPayoutAmount('');
      setPayoutNote('');
      notify(`Recorded ₹${amount} wallet withdrawal entry.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `wallet_transactions/${txId}`);
    }
  };

  const handleUpdateSubStatus = async (
    sub: SubscriptionHistoryDoc,
    status: SubscriptionHistoryDoc['status']
  ) => {
    try {
      await updateDoc(doc(db, 'subscriptions', sub.subId), {
        status,
        updatedAt: serverTimestamp(),
      });
      notify(`Subscription ${sub.subId} marked ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${sub.subId}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/90 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/80 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-slate-950 shadow-lg shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2 flex-wrap">
                <span>
                  {pickText(lang, {
                    en: 'Bharat Design Admin Command Center',
                    hi: 'भारत डिज़ाइन एडमिन कंट्रोल पैनल',
                    bn: 'ভারত ডিজাইন অ্যাডমিন কন্ট্রোল প্যানেল',
                  })}
                </span>
                <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded">
                  LIVE SYNC
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 font-mono">
                Admin: {firebaseUser?.email}
              </p>
            </div>
          </div>

          <button
            onClick={closeAdminPanel}
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-5 sm:px-6 py-3.5 bg-slate-950/50 border-b border-slate-800">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500/15 to-slate-900 border border-emerald-500/30">
            <div className="text-[10px] font-bold uppercase text-emerald-300 flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" />
              <span>Admin Wallet</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5 flex items-center">
              <IndianRupee className="w-4 h-4 text-emerald-400" />
              <span>{walletStats.balance.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
              <Crown className="w-3.5 h-3.5" />
              <span>Active Pro Users</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5">{walletStats.activeProUsers}</div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] font-bold uppercase text-sky-300 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>Total Users</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5">{usersList.length}</div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] font-bold uppercase text-rose-300 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5" />
              <span>Live Checkouts</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5">
              {walletStats.liveInitiated}
              <span className="text-[11px] font-normal text-slate-400 ml-1">
                / {subsList.length} total
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 sm:px-6 pt-3 border-b border-slate-800 bg-slate-950/30 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'wallet'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Wallet & Revenue ({walletList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'users'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Users & Moderation ({usersList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('subscriptions')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'subscriptions'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Live Subscriptions ({subsList.length})</span>
          </button>
        </div>

        {toastMsg && (
          <div className="mx-5 mt-3 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 font-semibold">
            {toastMsg}
          </div>
        )}

        {/* Tab Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {/* TAB 1: WALLET & REVENUE LEDGER */}
          {activeTab === 'wallet' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">Lifetime Collected Subscription Revenue</div>
                  <div className="text-2xl font-black text-emerald-400 mt-0.5">
                    ₹{walletStats.totalCredits.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Withdrawn / Adjusted: ₹{walletStats.totalDebits.toLocaleString('en-IN')} · Net Balance: ₹
                    {walletStats.balance.toLocaleString('en-IN')}
                  </div>
                </div>

                <form
                  onSubmit={handleRecordWalletPayout}
                  className="flex flex-col sm:flex-row gap-2 sm:items-center"
                >
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="Withdraw ₹"
                    className="w-full sm:w-28 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                  />
                  <input
                    type="text"
                    value={payoutNote}
                    onChange={(e) => setPayoutNote(e.target.value)}
                    placeholder="Bank / UPI payout note"
                    className="w-full sm:w-44 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    Record Payout
                  </button>
                </form>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-300">Wallet Ledger History</h3>
                {walletList.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                    No wallet transactions recorded yet. Payments via Razorpay will appear here automatically.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {walletList.map((tx) => (
                      <div
                        key={tx.txId}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              tx.type === 'credit'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {tx.type === 'credit' ? (
                              <ArrowDownLeft className="w-4 h-4" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {tx.userName} ({tx.userEmail})
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {tx.note} · <span className="font-mono">{tx.razorpayPaymentId}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-sm font-black ${
                              tx.type === 'credit' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {tx.type === 'credit' ? '+' : '-'}₹{tx.amountInr}
                          </div>
                          <div className="text-[10px] uppercase text-slate-500">{tx.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: USERS & MODERATION (BAN / BLOCK / KICK / REMOVE) */}
          {activeTab === 'users' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search user by name, verified email, or UID..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(['all', 'active', 'pro', 'banned', 'blocked', 'kicked'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setStatusFilter(f)}
                      className={`px-3 py-2 rounded-xl text-[11px] font-bold uppercase cursor-pointer ${
                        statusFilter === f
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                  No users found matching your filter.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredUsers.map((u) => {
                    const isUserPro = u.plan !== 'free' && u.planExpiresAt > Date.now();
                    const isSelf = u.uid === firebaseUser?.uid;
                    return (
                      <div
                        key={u.uid}
                        className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-white text-sm">{u.displayName}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                  u.status === 'active'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : u.status === 'banned'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : u.status === 'blocked'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-slate-700 text-slate-200'
                                }`}
                              >
                                {u.status}
                              </span>
                              {isUserPro && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  {u.plan}
                                </span>
                              )}
                              {u.emailVerified && (
                                <span className="text-[10px] text-emerald-400 font-semibold">
                                  Email Verified ✓
                                </span>
                              )}
                            </div>
                            <div className="text-slate-400 font-mono text-[11px] mt-0.5">
                              {u.email}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Activity: {u.lastActivity || 'Active'}
                            </div>
                            {u.banReason && (
                              <div className="text-[11px] text-rose-300 mt-1">
                                Moderation Note: {u.banReason}
                              </div>
                            )}
                          </div>

                          {/* Moderation Controls */}
                          {!isSelf && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setActionTargetUid(actionTargetUid === u.uid ? null : u.uid)
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
                              >
                                Reason
                              </button>

                              {u.status === 'active' ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid}
                                    onClick={() =>
                                      handleModerateUser(u, 'blocked', 'Temporarily blocked by Admin')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <ShieldOff className="w-3 h-3" />
                                    <span>Block</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid}
                                    onClick={() =>
                                      handleModerateUser(u, 'banned', 'Permanently banned by Admin')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>Ban</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid}
                                    onClick={() =>
                                      handleModerateUser(u, 'kicked', 'Removed from session by Admin')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/50 text-slate-200 border border-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <UserX className="w-3 h-3" />
                                    <span>Kick Out</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyId === u.uid}
                                  onClick={() => handleModerateUser(u, 'active', '')}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Restore Active</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busyId === u.uid}
                                onClick={() => handleAdminGrantOrRevokePro(u, !isUserPro)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Crown className="w-3 h-3" />
                                <span>{isUserPro ? 'Revoke Pro' : 'Grant Pro'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={busyId === u.uid}
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/30 cursor-pointer"
                                title="Delete User Record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {actionTargetUid === u.uid && (
                          <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
                            <input
                              type="text"
                              value={moderationReason}
                              onChange={(e) => setModerationReason(e.target.value)}
                              placeholder="Write ban/block/kick reason (then click Block, Ban, or Kick Out)..."
                              className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LIVE SUBSCRIPTION ACTIVITY & HISTORY */}
          {activeTab === 'subscriptions' && (
            <div className="space-y-2.5">
              {subsList.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                  No subscription attempts or orders yet. When users start or finish Razorpay checkout, live updates appear here.
                </div>
              ) : (
                subsList.map((sub) => (
                  <div
                    key={sub.subId}
                    className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white">
                          {sub.userName} ({sub.userEmail})
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            sub.status === 'active'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : sub.status === 'initiated'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        Plan: <strong className="text-amber-300">{sub.planId}</strong> · Amount:{' '}
                        <strong className="text-emerald-300">₹{sub.amountInr}</strong>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        Pay ID: {sub.razorpayPaymentId || 'Pending checkout'} · Order:{' '}
                        {sub.razorpayOrderId || sub.subId}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {sub.status !== 'active' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSubStatus(sub, 'active')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-bold cursor-pointer"
                        >
                          Mark Active
                        </button>
                      )}
                      {sub.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSubStatus(sub, 'revoked')}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-bold cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/70 text-[11px] text-slate-400">
          <span>Protected by Firestore Zero-Trust Rules · Verified Admin Only</span>
          <button
            type="button"
            onClick={closeAdminPanel}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            {pickText(lang, { en: 'Close Admin', hi: 'बंद करें', bn: 'বন্ধ করুন' })}
          </button>
        </div>
      </div>
    </div>
  );
};
