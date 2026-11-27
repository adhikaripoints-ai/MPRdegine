import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  MessageSquareHeart,
  Heart,
  Smile,
  Meh,
  Frown,
  Bug,
  Star,
  Send,
  CheckCircle2,
  Trash2,
  Clock,
  Camera,
  UserCheck,
  AlertCircle,
  MessageCircleReply,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { DesignProject } from '../types/design';
import {
  FeedbackMood,
  FeedbackCategory,
  FeedbackTag,
  FeedbackEntryDoc,
  FEEDBACK_CONSTRAINTS,
  FEEDBACK_MOODS,
  FEEDBACK_CATEGORIES,
  FEEDBACK_TAG_LABELS,
  FEEDBACK_STATUS_LABELS,
  toTimestampMillis,
} from '../types/feedback';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: DesignProject;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  onClose,
  currentProject,
}) => {
  const { lang } = useLanguage();
  const { firebaseUser, userProfile, signInWithGoogle, openUserPanel } = useAuth();

  const [activeTab, setActiveTab] = useState<'compose' | 'history'>('compose');
  const [mood, setMood] = useState<FeedbackMood>('delighted');
  const [rating, setRating] = useState<number>(5);
  const [category, setCategory] = useState<FeedbackCategory>('design_tools');
  const [selectedTags, setSelectedTags] = useState<FeedbackTag[]>([]);
  const [message, setMessage] = useState('');
  const [attachCanvasContext, setAttachCanvasContext] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    id: string;
    rating: number;
    category: FeedbackCategory;
  } | null>(null);
  const [myEntries, setMyEntries] = useState<FeedbackEntryDoc[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const isVerifiedUser = Boolean(firebaseUser && firebaseUser.emailVerified);

  useEffect(() => {
    if (!isOpen || !isVerifiedUser || !firebaseUser) {
      setMyEntries([]);
      return;
    }

    setHistoryLoading(true);
    const feedbackQuery = query(
      collection(db, 'feedback_entries'),
      where('userId', '==', firebaseUser.uid)
    );

    const unsub = onSnapshot(
      feedbackQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as FeedbackEntryDoc)
          .sort((a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt));
        setMyEntries(rows);
        setHistoryLoading(false);
      },
      (error) => {
        setHistoryLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'feedback_entries');
      }
    );

    return () => unsub();
  }, [isOpen, isVerifiedUser, firebaseUser]);

  const canvasSnapshot = useMemo(() => {
    const modeLabel = currentProject.mode || 'banner';
    const raw = `${modeLabel} · ${currentProject.width}x${currentProject.height} · ${currentProject.layers.length} layers · ${lang.toUpperCase()}`;
    return raw.slice(0, FEEDBACK_CONSTRAINTS.MAX_CONTEXT_LEN);
  }, [currentProject.mode, currentProject.width, currentProject.height, currentProject.layers.length, lang]);

  const unreadRepliesCount = useMemo(
    () => myEntries.filter((e) => e.adminReply && e.adminReply.trim().length > 0).length,
    [myEntries]
  );

  if (!isOpen) return null;

  const renderMoodIcon = (id: FeedbackMood, isActive: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-amber-400'}`;
    switch (id) {
      case 'delighted':
        return <Heart className={cls} />;
      case 'smooth':
        return <Smile className={cls} />;
      case 'neutral':
        return <Meh className={cls} />;
      case 'frustrated':
        return <Frown className={cls} />;
      case 'bug':
        return <Bug className={cls} />;
    }
  };

  const handleSelectMood = (mId: FeedbackMood, defaultRating: number) => {
    setMood(mId);
    setRating(defaultRating);
    if (mId === 'bug') {
      setCategory('bug_report');
    }
  };

  const handleToggleTag = (tag: FeedbackTag) => {
    setErrorText(null);
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= FEEDBACK_CONSTRAINTS.MAX_TAGS) return prev;
      return [...prev, tag];
    });
  };

  const handleQuickGoogleAuth = async () => {
    setAuthBusy(true);
    setErrorText(null);
    const res = await signInWithGoogle();
    setAuthBusy(false);
    if (!res.ok && res.error) {
      setErrorText(res.error);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    if (!firebaseUser || !firebaseUser.emailVerified) {
      setErrorText(
        pickText(lang, {
          en: 'Please verify your Google or Email account first to submit feedback.',
          hi: 'फ़ीडबैक भेजने के लिए कृपया पहले अपना Google या ईमेल खाता सत्यापित करें।',
          bn: 'ফিডব্যাক পাঠাতে অনুগ্রহ করে প্রথমে আপনার Google বা ইমেইল অ্যাকাউন্ট ভেরিফাই করুন।',
        })
      );
      return;
    }

    const cleanMessage = message.trim().slice(0, FEEDBACK_CONSTRAINTS.MAX_MESSAGE_LEN);
    if (cleanMessage.length < FEEDBACK_CONSTRAINTS.MIN_MESSAGE_LEN) {
      setErrorText(
        pickText(lang, {
          en: `Please write at least ${FEEDBACK_CONSTRAINTS.MIN_MESSAGE_LEN} characters.`,
          hi: `कृपया कम से कम ${FEEDBACK_CONSTRAINTS.MIN_MESSAGE_LEN} अक्षर लिखें।`,
          bn: `অনুগ্রহ করে কমপক্ষে ${FEEDBACK_CONSTRAINTS.MIN_MESSAGE_LEN} অক্ষর লিখুন।`,
        })
      );
      return;
    }

    const cleanName = (
      userProfile?.displayName ||
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'MPR Creator'
    )
      .trim()
      .slice(0, FEEDBACK_CONSTRAINTS.MAX_AUTHOR_NAME_LEN) || 'MPR Creator';

    const cleanEmail = (firebaseUser.email || '').trim().slice(0, FEEDBACK_CONSTRAINTS.MAX_EMAIL_LEN);
    if (!cleanEmail || cleanEmail.length < 3) {
      setErrorText(
        pickText(lang, {
          en: 'Verified account email is required.',
          hi: 'सत्यापित ईमेल पता आवश्यक है।',
          bn: 'ভেরিফাইড ইমেইল প্রয়োজন।',
        })
      );
      return;
    }

    const clampedRating = Math.max(1, Math.min(5, Math.round(rating)));
    const boundedTags = selectedTags.slice(0, FEEDBACK_CONSTRAINTS.MAX_TAGS);
    const contextVal = attachCanvasContext ? canvasSnapshot : '';
    const feedbackId = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'feedback_entries', feedbackId), {
        feedbackId,
        userId: firebaseUser.uid,
        authorName: cleanName,
        userEmail: cleanEmail,
        mood,
        rating: clampedRating,
        category,
        tags: boundedTags,
        message: cleanMessage,
        canvasContext: contextVal,
        status: 'new',
        adminReply: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedTicket({ id: feedbackId, rating: clampedRating, category });
      setMessage('');
      setSelectedTags([]);
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        handleFirestoreError(err, OperationType.CREATE, `feedback_entries/${feedbackId}`);
      } else {
        setErrorText(
          pickText(lang, {
            en: 'Could not send feedback right now. Please try again.',
            hi: 'अभी फ़ीडबैक नहीं भेजा जा सका। कृपया पुनः प्रयास करें।',
            bn: 'এই মুহূর্তে ফিডব্যাক পাঠানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
          })
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEntry = async (feedbackId: string) => {
    try {
      await deleteDoc(doc(db, 'feedback_entries', feedbackId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `feedback_entries/${feedbackId}`);
    }
  };

  const statusTone = (status: FeedbackEntryDoc['status']) => {
    switch (status) {
      case 'shipped':
        return 'text-emerald-400';
      case 'planned':
        return 'text-sky-400';
      case 'reviewing':
        return 'text-amber-400';
      default:
        return 'text-slate-300';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <MessageSquareHeart className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white leading-snug">
                {pickText(lang, {
                  en: 'Studio Feedback & Direct Replies',
                  hi: 'स्टूडियो फ़ीडबैक व सीधा जवाब',
                  bn: 'স্টুডিও ফিডব্যাক ও সরাসরি উত্তর',
                })}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {pickText(lang, {
                  en: 'Rate your experience, attach your active canvas size, and track admin replies live.',
                  hi: 'अपना अनुभव साझा करें, कैनवास विवरण जोड़ें और एडमिन का जवाब लाइव देखें।',
                  bn: 'আপনার অভিজ্ঞতা জানান, বর্তমান ক্যানভাস সাইজ যুক্ত করুন এবং অ্যাডমিনের উত্তর লাইভ দেখুন।',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Feedback Modal"
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-800 bg-slate-950/40 flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('compose');
                setSubmittedTicket(null);
              }}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'compose'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'Share Feedback', hi: 'फ़ीडबैक भेजें', bn: 'ফিডব্যাক পাঠান' })}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'history'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, {
                en: `My Inbox (${myEntries.length})`,
                hi: `मेरा इनबॉक्स (${myEntries.length})`,
                bn: `আমার ইনবক্স (${myEntries.length})`,
              })}
              {unreadRepliesCount > 0 && activeTab !== 'history' && (
                <span className="ml-1.5 text-emerald-400 font-bold">· {unreadRepliesCount}</span>
              )}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          {activeTab === 'compose' ? (
            submittedTicket ? (
              /* Instant Studio Ticket Receipt */
              <div className="p-6 bg-slate-950 border border-emerald-500/40 rounded-2xl text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-white">
                    {pickText(lang, {
                      en: 'Thank You! Feedback Received',
                      hi: 'धन्यवाद! आपका फ़ीडबैक मिल गया',
                      bn: 'ধন্যবাদ! আপনার ফিডব্যাক পৌঁছেছে',
                    })}
                  </h3>
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    Ticket #{submittedTicket.id.slice(-8).toUpperCase()} · {submittedTicket.rating}/5 ★ ·{' '}
                    {
                      FEEDBACK_CATEGORIES.find((c) => c.id === submittedTicket.category)?.label[
                        lang
                      ]
                    }
                  </div>
                  <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed pt-1">
                    {pickText(lang, {
                      en: 'Your message is synced directly with the MPR Studio team. Check "My Inbox" anytime for status updates and official replies.',
                      hi: 'आपका संदेश सीधे एमपीआर स्टूडियो टीम तक पहुँच गया है। जवाब देखने के लिए "मेरा इनबॉक्स" खोलें।',
                      bn: 'আপনার বার্তা সরাসরি এম্পিয়ার স্টুডিও টিমের কাছে পৌঁছেছে। স্ট্যাটাস ও উত্তর দেখতে "আমার ইনबॉक्स" দেখুন।',
                    })}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs cursor-pointer whitespace-nowrap"
                  >
                    {pickText(lang, {
                      en: 'View My Inbox & Status',
                      hi: 'इनबॉक्स व स्टेटस देखें',
                      bn: 'আমার ইনবক্স দেখুন',
                    })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedTicket(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl text-xs cursor-pointer whitespace-nowrap"
                  >
                    {pickText(lang, {
                      en: 'Send Another Note',
                      hi: 'एक और संदेश भेजें',
                      bn: 'আরেকটি ফিডব্যাক দিন',
                    })}
                  </button>
                </div>
              </div>
            ) : (
              <form id="studio-feedback-form" onSubmit={handleSubmitFeedback} className="space-y-5">
                {/* Step 1: Studio Vibe / Mood Dial */}
                <div className="space-y-2">
                  <label className="font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: '1. How does the studio feel today?',
                      hi: '१. आज आपका डिज़ाइन अनुभव कैसा रहा?',
                      bn: '১. আজকের ডিজাইন অভিজ্ঞতা কেমন লাগলো?',
                    })}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {FEEDBACK_MOODS.map((item) => {
                      const isActive = mood === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectMood(item.id, item.defaultRating)}
                          className={`p-2.5 rounded-xl border text-left sm:text-center flex sm:flex-col items-center gap-2 sm:gap-1.5 transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                          }`}
                        >
                          {renderMoodIcon(item.id, isActive)}
                          <span className="text-[11px] leading-tight whitespace-nowrap">
                            {item.label[lang]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: 5-Star Precision Rating + Category */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-slate-800/80">
                  <div className="space-y-2 pt-2">
                    <label className="font-semibold text-slate-200 flex items-center justify-between">
                      <span>
                        {pickText(lang, {
                          en: '2. Overall Rating',
                          hi: '२. स्टार रेटिंग',
                          bn: '২. স্টার রেটিং',
                        })}
                      </span>
                      <span className="font-mono tabular-nums text-amber-400 font-bold">
                        {rating}/5
                      </span>
                    </label>
                    <div className="flex items-center gap-1.5 p-2 bg-slate-950 border border-slate-800 rounded-xl">
                      {[1, 2, 3, 4, 5].map((starVal) => {
                        const active = starVal <= rating;
                        return (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setRating(starVal)}
                            aria-label={`Rate ${starVal} out of 5`}
                            className="flex-1 py-1.5 flex items-center justify-center rounded-lg hover:bg-slate-900 transition-colors cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 transition-colors ${
                                active
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-600'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="font-semibold text-slate-200 block">
                      {pickText(lang, {
                        en: '3. Topic Area',
                        hi: '३. विषय चुनें',
                        bn: '৩. বিষয় বেছে নিন',
                      })}
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                      className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                    >
                      {FEEDBACK_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label[lang]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Step 3: Quick Impact Chips (Max 4) */}
                <div className="space-y-2 pt-1 border-t border-slate-800/80">
                  <div className="flex items-center justify-between pt-2">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, {
                        en: '4. Highlight Areas (Optional, up to 4)',
                        hi: '४. मुख्य बिंदु चुनें (वैकल्पिक, अधिकतम 4)',
                        bn: '৪. পছন্দের বা উন্নতির দিক (সর্বোচ্চ ৪টি)',
                      })}
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {selectedTags.length}/{FEEDBACK_CONSTRAINTS.MAX_TAGS}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(FEEDBACK_TAG_LABELS) as FeedbackTag[]).map((tagKey) => {
                      const active = selectedTags.includes(tagKey);
                      return (
                        <button
                          key={tagKey}
                          type="button"
                          onClick={() => handleToggleTag(tagKey)}
                          className={`px-3 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                          }`}
                        >
                          {FEEDBACK_TAG_LABELS[tagKey][lang]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 4: Detailed Message */}
                <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                  <div className="flex items-center justify-between pt-2">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, {
                        en: '5. Your Message *',
                        hi: '५. आपका संदेश *',
                        bn: '৫. আপনার মতামত বা পরামর্শ *',
                      })}
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {message.trim().length}/{FEEDBACK_CONSTRAINTS.MAX_MESSAGE_LEN}
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) =>
                      setMessage(e.target.value.slice(0, FEEDBACK_CONSTRAINTS.MAX_MESSAGE_LEN))
                    }
                    placeholder={pickText(lang, {
                      en: 'Tell us what you loved, what template or font you want next, or any issue you noticed...',
                      hi: 'हमें बताएँ कि आपको क्या पसंद आया, कौन सा नया टेम्पलेट/फ़ॉन्ट चाहिए, या कोई समस्या...',
                      bn: 'আপনার ভালো লাগা, নতুন কোন টেমপ্লেট বা ফন্ট দরকার, অথবা কোনো সমস্যার কথা লিখুন...',
                    })}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-xl text-xs text-slate-100 placeholder:text-slate-500 resize-none leading-relaxed"
                  />
                </div>

                {/* Unique Context Snapshot Toggle */}
                <div className="flex items-center justify-between gap-3 p-3 bg-slate-950 border border-slate-800 rounded-xl">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Camera className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-200">
                        {pickText(lang, {
                          en: 'Attach Active Canvas Info',
                          hi: 'वर्तमान कैनवास विवरण जोड़ें',
                          bn: 'বর্তমান ক্যানভাসের তথ্য যুক্ত করুন',
                        })}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono truncate">
                        {canvasSnapshot}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={attachCanvasContext}
                    onClick={() => setAttachCanvasContext((prev) => !prev)}
                    className={`w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      attachCanvasContext ? 'bg-amber-400' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-slate-950 transition-transform ${
                        attachCanvasContext ? 'left-5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* Guest Verification Prompt (Preserves Form Draft) */}
                {!isVerifiedUser && (
                  <div className="p-3.5 bg-slate-950 border border-amber-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <UserCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-[11px] text-slate-300 leading-relaxed">
                        {pickText(lang, {
                          en: 'Sign in with a verified Google or Email account to submit feedback and receive direct replies.',
                          hi: 'फ़ीडबैक भेजने और सीधा जवाब पाने के लिए सत्यापित Google या ईमेल से लॉगिन करें।',
                          bn: 'ফিডব্যাক পাঠাতে এবং সরাসরি উত্তর পেতে ভেরিফাইড Google বা ইমেইল দিয়ে সাইন ইন করুন।',
                        })}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleQuickGoogleAuth}
                        disabled={authBusy}
                        className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-lg text-[11px] whitespace-nowrap cursor-pointer"
                      >
                        {authBusy
                          ? '...'
                          : pickText(lang, {
                              en: 'Google Sign In',
                              hi: 'Google लॉगिन',
                              bn: 'Google সাইন ইন',
                            })}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          openUserPanel();
                        }}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-lg text-[11px] whitespace-nowrap cursor-pointer"
                      >
                        {pickText(lang, { en: 'Account', hi: 'खाता', bn: 'অ্যাকাউন্ট' })}
                      </button>
                    </div>
                  </div>
                )}

                {errorText && (
                  <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl flex items-center gap-2 text-rose-300 text-xs">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{errorText}</span>
                  </div>
                )}
              </form>
            )
          ) : (
            /* TAB 2: MY FEEDBACK & ADMIN REPLIES */
            <div className="space-y-3">
              {!isVerifiedUser ? (
                <div className="py-10 px-4 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/50 space-y-3">
                  <UserCheck className="w-9 h-9 text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                    {pickText(lang, {
                      en: 'Sign in with your verified Google or Email account to view your feedback history and team replies.',
                      hi: 'अपना पिछला फ़ीडबैक और टीम के जवाब देखने के लिए कृपया लॉगिन करें।',
                      bn: 'আপনার পাঠানো ফিডব্যাক ও অ্যাডমিনের উত্তর দেখতে সাইন ইন করুন।',
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={handleQuickGoogleAuth}
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    {pickText(lang, {
                      en: 'Sign In with Google',
                      hi: 'Google से लॉगिन करें',
                      bn: 'Google দিয়ে সাইন ইন করুন',
                    })}
                  </button>
                </div>
              ) : historyLoading ? (
                <div className="space-y-3">
                  <div className="h-24 rounded-2xl bg-slate-950 border border-slate-800 animate-pulse" />
                  <div className="h-24 rounded-2xl bg-slate-950 border border-slate-800 animate-pulse" />
                </div>
              ) : myEntries.length === 0 ? (
                <div className="py-10 px-4 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/50 space-y-3">
                  <MessageSquareHeart className="w-9 h-9 text-slate-500 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-200">
                      {pickText(lang, {
                        en: 'No feedback submitted yet',
                        hi: 'अभी तक कोई फ़ीडबैक नहीं भेजा गया',
                        bn: 'এখনো কোনো ফিডব্যাক পাঠানো হয়নি',
                      })}
                    </p>
                    <p className="text-xs text-slate-400">
                      {pickText(lang, {
                        en: 'Share your thoughts in the first tab to track progress and replies here.',
                        hi: 'पहले टैब से अपना फ़ीडबैक भेजें और यहाँ स्टेटस देखें।',
                        bn: 'প্রথম ট্যাব থেকে আপনার মতামত পাঠান এবং এখানে আপডেট দেখুন।',
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('compose')}
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    {pickText(lang, {
                      en: 'Write Feedback',
                      hi: 'फ़ीडबैक लिखें',
                      bn: 'ফিডব্যাক লিখুন',
                    })}
                  </button>
                </div>
              ) : (
                myEntries.map((entry) => {
                  const ms = toTimestampMillis(entry.createdAt);
                  const catLabel =
                    FEEDBACK_CATEGORIES.find((c) => c.id === entry.category)?.label[lang] ||
                    entry.category;
                  return (
                    <div
                      key={entry.feedbackId}
                      className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                          <span className={`font-bold ${statusTone(entry.status)}`}>
                            {FEEDBACK_STATUS_LABELS[entry.status]?.[lang] || entry.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-400 font-semibold">{entry.rating}/5 ★</span>
                          <span aria-hidden="true">·</span>
                          <span>{catLabel}</span>
                          {ms > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {new Date(ms).toLocaleDateString()}
                              </span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.feedbackId)}
                          title="Delete feedback"
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-slate-900 rounded-lg transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {entry.message}
                      </p>

                      {(entry.tags.length > 0 || entry.canvasContext) && (
                        <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                          {entry.tags.map((tag) => (
                            <span key={tag} className="text-slate-300">
                              #{FEEDBACK_TAG_LABELS[tag]?.[lang] || tag}
                            </span>
                          ))}
                          {entry.canvasContext && (
                            <span className="font-mono text-slate-500">
                              [{entry.canvasContext}]
                            </span>
                          )}
                        </div>
                      )}

                      {entry.adminReply && (
                        <div className="pt-2.5 mt-2 border-t border-slate-800 space-y-1">
                          <div className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                            <MessageCircleReply className="w-3.5 h-3.5" />
                            <span>
                              {pickText(lang, {
                                en: 'MPR Studio Team Reply',
                                hi: 'एमपीआर स्टूडियो टीम का जवाब',
                                bn: 'এম্পিয়ার স্টুডিও টিমের উত্তর',
                              })}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {entry.adminReply}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/70">
          <span className="text-[11px] text-slate-400">
            {isVerifiedUser
              ? `${firebaseUser?.email}`
              : pickText(lang, {
                  en: 'Verified account protects spam-free feedback',
                  hi: 'सत्यापित खाता स्पैम-मुक्त फ़ीडबैक सुनिश्चित करता है',
                  bn: 'ভেরিফাইড অ্যাকাউন্ট নিরাপদ ও স্প্যামমুক্ত ফিডব্যাক নিশ্চিত করে',
                })}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 hover:bg-slate-800 text-slate-300 hover:text-white rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              {pickText(lang, { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ করুন' })}
            </button>
            {activeTab === 'compose' && !submittedTicket && (
              <button
                type="submit"
                form="studio-feedback-form"
                disabled={submitting || !isVerifiedUser || message.trim().length < FEEDBACK_CONSTRAINTS.MIN_MESSAGE_LEN}
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? pickText(lang, { en: 'Sending...', hi: 'भेज रहे हैं...', bn: 'পাঠানো হচ্ছে...' })
                    : pickText(lang, { en: 'Submit Feedback', hi: 'फ़ीडबैक भेजें', bn: 'ফিডব্যাক পাঠান' })}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
