import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  FolderOpen,
  Save,
  Trash2,
  Copy,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  Cloud,
  CloudUpload,
  HardDrive,
  Loader2,
  LogIn,
} from 'lucide-react';
import { DesignProject } from '../types/design';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  CloudProjectDoc,
  cloudDocToDesignProject,
  deleteCloudProject,
  extractMillis,
  sanitizeFirestoreProjectId,
  saveCloudProject,
  subscribeCloudProjects,
} from '../utils/cloudProjects';

export interface SavedDesignEntry {
  id: string;
  title: string;
  updatedAt: string;
  project: DesignProject;
}

type LibraryFilter = 'all' | 'cloud' | 'local';

interface UnifiedProjectCard {
  id: string;
  title: string;
  updatedAtMs: number;
  project: DesignProject;
  source: 'cloud' | 'local';
  hasLocalBackup: boolean;
  hasCloudCopy: boolean;
}

const LIBRARY_STORAGE_KEY = 'bharat_design_library_v1';

interface SavedProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: DesignProject;
  onLoadProject: (project: DesignProject) => void;
  onRenameCurrentTitle?: (newTitle: string) => void;
}

function readLibrary(): SavedDesignEntry[] {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedDesignEntry =>
        Boolean(
          item &&
            typeof item.id === 'string' &&
            item.project &&
            typeof item.project.width === 'number' &&
            typeof item.project.height === 'number' &&
            Array.isArray(item.project.layers)
        )
    );
  } catch {
    return [];
  }
}

export const SavedProjectsModal: React.FC<SavedProjectsModalProps> = ({
  isOpen,
  onClose,
  currentProject,
  onLoadProject,
  onRenameCurrentTitle,
}) => {
  const { lang } = useLanguage();
  const { firebaseUser, userProfile, openUserPanel, logUserActivity } = useAuth();
  const isOnline = useOnlineStatus();

  const canUseCloud = Boolean(
    firebaseUser?.emailVerified && userProfile && userProfile.status === 'active'
  );

  const [localEntries, setLocalEntries] = useState<SavedDesignEntry[]>([]);
  const [cloudDocs, setCloudDocs] = useState<CloudProjectDoc[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<LibraryFilter>('all');
  const [projectName, setProjectName] = useState(currentProject.title || 'My MPR Hub Project');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (isOpen) {
      setLocalEntries(readLibrary());
      setProjectName(currentProject.title || 'My MPR Hub Project');
      setStatusMessage(null);
    }
  }, [isOpen, currentProject.title]);

  // Real-time Firestore cloud subscription when verified & active user opens modal
  useEffect(() => {
    if (!isOpen || !canUseCloud || !firebaseUser) {
      setCloudDocs([]);
      setCloudLoading(false);
      return;
    }

    setCloudLoading(true);
    const unsub = subscribeCloudProjects(
      firebaseUser.uid,
      (docs) => {
        setCloudDocs(docs);
        setCloudLoading(false);
      },
      () => {
        setCloudLoading(false);
      }
    );

    return () => unsub();
  }, [isOpen, canUseCloud, firebaseUser]);

  const mergedCards = useMemo<UnifiedProjectCard[]>(() => {
    const cloudIdSet = new Set(cloudDocs.map((d) => d.projectId));
    const localIdSet = new Set(localEntries.map((e) => sanitizeFirestoreProjectId(e.id)));

    const cloudCards: UnifiedProjectCard[] = cloudDocs.map((docData) => ({
      id: docData.projectId,
      title: docData.title,
      updatedAtMs: extractMillis(docData.updatedAt),
      project: cloudDocToDesignProject(docData),
      source: 'cloud',
      hasLocalBackup: localIdSet.has(docData.projectId),
      hasCloudCopy: true,
    }));

    const localCards: UnifiedProjectCard[] = localEntries.map((entry) => {
      const safeId = sanitizeFirestoreProjectId(entry.id);
      return {
        id: entry.id,
        title: entry.title,
        updatedAtMs: extractMillis(entry.updatedAt),
        project: entry.project,
        source: 'local',
        hasLocalBackup: true,
        hasCloudCopy: cloudIdSet.has(safeId),
      };
    });

    let combined: UnifiedProjectCard[] = [];
    if (filterTab === 'cloud') {
      combined = cloudCards;
    } else if (filterTab === 'local') {
      combined = localCards;
    } else {
      const uniqueLocal = localCards.filter((l) => !l.hasCloudCopy);
      combined = [...cloudCards, ...uniqueLocal].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter((c) => c.title.toLowerCase().includes(q));
  }, [cloudDocs, localEntries, filterTab, searchQuery]);

  if (!isOpen) return null;

  const persistLocalEntries = (next: SavedDesignEntry[]): boolean => {
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(next));
      setLocalEntries(next);
      return true;
    } catch {
      setStatusMessage({
        type: 'err',
        text: pickText(lang, {
          en: 'Browser storage full. Delete older device drafts or save to Cloud.',
          hi: 'ब्राउज़र स्टोरेज भर गया है। पुराने ड्राफ्ट हटाएँ या क्लाउड में सेव करें।',
          bn: 'ব্রাউজার স্টোরেজ পূর্ণ। পুরোনো ড্রাফট মুছুন বা ক্লাউডে সেভ করুন।',
        }),
      });
      return false;
    }
  };

  const upsertLocalBackup = (targetProject: DesignProject, cleanTitle: string): boolean => {
    const clonedProject: DesignProject = {
      ...JSON.parse(JSON.stringify(targetProject)),
      title: cleanTitle,
    };
    const newEntry: SavedDesignEntry = {
      id: clonedProject.id,
      title: cleanTitle,
      updatedAt: new Date().toISOString(),
      project: clonedProject,
    };
    const next = [newEntry, ...localEntries.filter((e) => e.id !== clonedProject.id)];
    return persistLocalEntries(next);
  };

  const handleSaveLocal = () => {
    const cleanTitle = projectName.trim() || 'Untitled Design';
    if (upsertLocalBackup(currentProject, cleanTitle)) {
      onRenameCurrentTitle?.(cleanTitle);
      setStatusMessage({
        type: 'ok',
        text: pickText(lang, {
          en: `Saved "${cleanTitle}" on this device.`,
          hi: `"${cleanTitle}" इस डिवाइस पर सेव हो गया।`,
          bn: `"${cleanTitle}" এই ডিভাইসে সেভ হয়েছে।`,
        }),
      });
    }
  };

  const handleSaveToCloud = async (saveAsNewCopy = false) => {
    if (!canUseCloud || !firebaseUser) {
      setStatusMessage({
        type: 'err',
        text: pickText(lang, {
          en: 'Please sign in with a verified email to save designs to your Cloud Account.',
          hi: 'क्लाउड अकाउंट में सेव करने के लिए कृपया वेरिफ़ाइड ईमेल से लॉगिन करें।',
          bn: 'ক্লাউড অ্যাকাউন্টে সেভ করতে অনুগ্রহ করে ভেরিফায়েড ইমেইল দিয়ে লগইন করুন।',
        }),
      });
      return;
    }
    if (!isOnline) {
      setStatusMessage({
        type: 'err',
        text: pickText(lang, {
          en: 'You are offline. Save on Device now and upload to Cloud when internet returns.',
          hi: 'आप ऑफ़लाइन हैं। अभी डिवाइस पर सेव करें और इंटरनेट आने पर क्लाउड पर अपलोड करें।',
          bn: 'আপনি অফলাইনে আছেন। এখন ডিভাইসে সেভ করুন, ইন্টারনেট ফিরলে ক্লাউডে আপলোড করুন।',
        }),
      });
      return;
    }

    const baseTitle = projectName.trim() || 'Untitled Design';
    const cleanTitle = saveAsNewCopy ? `${baseTitle} Copy` : baseTitle;
    const targetId = saveAsNewCopy ? `proj_${Date.now()}` : sanitizeFirestoreProjectId(currentProject.id);

    const projectToSave: DesignProject = {
      ...JSON.parse(JSON.stringify(currentProject)),
      id: targetId,
      title: cleanTitle,
    };

    setIsSavingCloud(true);
    setStatusMessage(null);
    try {
      const result = await saveCloudProject(firebaseUser.uid, projectToSave);
      upsertLocalBackup({ ...projectToSave, id: result.projectId }, cleanTitle);
      if (!saveAsNewCopy) {
        onRenameCurrentTitle?.(cleanTitle);
      }
      void logUserActivity(`Saved cloud project "${cleanTitle}"`);
      setStatusMessage({
        type: 'ok',
        text: result.wasCompressed
          ? pickText(lang, {
              en: `Saved "${cleanTitle}" to Cloud (images optimized automatically for fast sync).`,
              hi: `"${cleanTitle}" क्लाउड में सेव हो गया (फ़ास्ट सिंक के लिए इमेज ऑप्टिमाइज़ की गई)।`,
              bn: `"${cleanTitle}" ক্লাউড অ্যাকাউন্টে সেভ হয়েছে (দ্রুত সিঙ্কের জন্য ছবি অপ্টিমাইজ করা হয়েছে)।`,
            })
          : pickText(lang, {
              en: saveAsNewCopy
                ? `Saved new copy "${cleanTitle}" to your Cloud Account.`
                : `Synced "${cleanTitle}" to your Cloud Account.`,
              hi: saveAsNewCopy
                ? `नई कॉपी "${cleanTitle}" क्लाउड अकाउंट में सेव हो गई।`
                : `"${cleanTitle}" आपके क्लाउड अकाउंट में सिंक हो गया।`,
              bn: saveAsNewCopy
                ? `নতুন কপি "${cleanTitle}" আপনার ক্লাউড অ্যাকাউন্টে সেভ হয়েছে।`
                : `"${cleanTitle}" আপনার ক্লাউড অ্যাকাউন্টে সেভ ও সিঙ্ক হয়েছে।`,
            }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'CLOUD_IMAGE_TOO_LARGE' || msg === 'CLOUD_PROJECT_TOO_LARGE') {
        setStatusMessage({
          type: 'err',
          text: pickText(lang, {
            en: 'Design images exceed 1MB cloud limit. Remove an extra photo layer or save locally on device.',
            hi: 'डिज़ाइन इमेज 1MB क्लाउड सीमा से बड़ी है। कृपया अतिरिक्त फ़ोटो हटाएँ या डिवाइस पर सेव करें।',
            bn: 'ডিজাইনের ছবি ১MB ক্লাউড সীমার চেয়ে বড়। অতিরিক্ত ছবি কমিয়ে আবার চেষ্টা করুন বা ডিভাইসে সেভ করুন।',
          }),
        });
      } else {
        setStatusMessage({
          type: 'err',
          text: pickText(lang, {
            en: 'Could not save to Cloud right now. Saved safely on this device instead.',
            hi: 'अभी क्लाउड में सेव नहीं हो सका। कृपया डिवाइस सेव का उपयोग करें।',
            bn: 'এখনই ক্লাউডে সেভ করা যায়নি। দয়া করে আবার চেষ্টা করুন বা ডিভাইসে সেভ করুন।',
          }),
        });
      }
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleUploadLocalToCloud = async (entry: UnifiedProjectCard) => {
    if (!canUseCloud || !firebaseUser || !isOnline) return;
    setSyncingId(entry.id);
    setStatusMessage(null);
    try {
      await saveCloudProject(firebaseUser.uid, entry.project);
      void logUserActivity(`Uploaded "${entry.title}" to Cloud`);
      setStatusMessage({
        type: 'ok',
        text: pickText(lang, {
          en: `Uploaded "${entry.title}" to your Cloud Account.`,
          hi: `"${entry.title}" क्लाउड पर अपलोड हो गया।`,
          bn: `"${entry.title}" আপনার ক্লাউড অ্যাকাউন্টে আপলোড হয়েছে।`,
        }),
      });
    } catch {
      setStatusMessage({
        type: 'err',
        text: pickText(lang, {
          en: 'Failed to upload design to Cloud (project may exceed 1MB size limit).',
          hi: 'क्लाउड अपलोड विफल रहा (प्रोजेक्ट 1MB सीमा से बड़ा हो सकता है)।',
          bn: 'ক্লাউডে আপলোড ব্যর্থ হয়েছে (প্রজেক্ট ১MB সীমার চেয়ে বড় হতে পারে)।',
        }),
      });
    } finally {
      setSyncingId(null);
    }
  };

  const handleDeleteCard = async (card: UnifiedProjectCard) => {
    const key = `${card.source}:${card.id}`;
    setDeletingKey(key);
    try {
      if (card.source === 'cloud') {
        if (!firebaseUser) return;
        await deleteCloudProject(firebaseUser.uid, card.id);
        setStatusMessage({
          type: 'ok',
          text: pickText(lang, {
            en: `Deleted "${card.title}" from Cloud.`,
            hi: `"${card.title}" क्लाउड से हटाया गया।`,
            bn: `"${card.title}" ক্লাউড থেকে ডিলিট হয়েছে।`,
          }),
        });
      } else {
        const next = localEntries.filter((e) => e.id !== card.id);
        persistLocalEntries(next);
      }
    } catch {
      setStatusMessage({
        type: 'err',
        text: pickText(lang, {
          en: 'Failed to delete project. Check your connection and try again.',
          hi: 'प्रोजेक्ट हटाने में त्रुटि हुई।',
          bn: 'প্রজেক্ট ডিলিট করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
        }),
      });
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-white leading-snug">
                  {pickText(lang, {
                    en: 'Cloud & Saved Designs',
                    hi: 'क्लाउड और सेव डिज़ाइन',
                    bn: 'ক্লাউড ও সেভ করা ডিজাইন',
                  })}
                </h2>
                {canUseCloud ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-emerald-300">
                    <Cloud className="w-3 h-3" />
                    <span>
                      {pickText(lang, {
                        en: 'Cloud Sync Active',
                        hi: 'क्लाउड सिंक सक्रिय',
                        bn: 'ক্লাউড সিঙ্ক চালু',
                      })}
                    </span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openUserPanel();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>
                      {pickText(lang, {
                        en: 'Sign in for Cloud Sync',
                        hi: 'क्लाउड सिंक के लिए लॉगिन करें',
                        bn: 'ক্লাউড সিঙ্কের জন্য লগইন করুন',
                      })}
                    </span>
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {pickText(lang, {
                  en: 'Save designs to your account to edit anytime from any phone or computer.',
                  hi: 'किसी भी फ़ोन या कंप्यूटर से कभी भी एडिट करने के लिए डिज़ाइन अपने अकाउंट में सेव करें।',
                  bn: 'যেকোনো ফোন বা পিসি থেকে পরে আবার এডিট করতে আপনার অ্যাকাউন্টে ডিজাইন সেভ করুন।',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Save Current Design Bar */}
        <div className="p-4 sm:px-6 border-b border-slate-800 bg-slate-950/40 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder={pickText(lang, {
                en: 'Enter project name (e.g. Durga Puja Shop Banner)',
                hi: 'प्रोजेक्ट का नाम लिखें...',
                bn: 'ডিজাইনের নাম লিখুন...',
              })}
              className="flex-1 px-3.5 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSavingCloud}
                onClick={() => void handleSaveToCloud(false)}
                className="flex-1 sm:flex-initial justify-center px-3.5 py-2 bg-gradient-to-r from-emerald-400 to-amber-400 hover:from-emerald-300 hover:to-amber-300 disabled:opacity-60 text-slate-950 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md shadow-emerald-500/15"
              >
                {isSavingCloud ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {pickText(lang, {
                    en: 'Save to Cloud',
                    hi: 'क्लाउड में सेव',
                    bn: 'ক্লাউডে সেভ করুন',
                  })}
                </span>
              </button>

              <button
                type="button"
                disabled={isSavingCloud}
                onClick={() => void handleSaveToCloud(true)}
                className="flex-1 sm:flex-initial justify-center px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title={pickText(lang, {
                  en: 'Save a separate duplicate in Cloud',
                  hi: 'क्लाउड में नई कॉपी सेव करें',
                  bn: 'ক্লাউডে আলাদা নতুন কপি সেভ করুন',
                })}
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>{pickText(lang, { en: 'Cloud Copy', hi: 'क्लाउड कॉपी', bn: 'ক্লাউড কপি' })}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveLocal}
                className="flex-1 sm:flex-initial justify-center px-3 py-2 bg-slate-950 border border-slate-700 hover:border-amber-400 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title={pickText(lang, {
                  en: 'Save locally inside this browser',
                  hi: 'इस डिवाइस में लोकल सेव करें',
                  bn: 'শুধু এই ডিভাইসে সেভ করুন',
                })}
              >
                <Save className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{pickText(lang, { en: 'Save Local', hi: 'डिवाइस सेव', bn: 'ডিভাইসে সেভ' })}</span>
              </button>
            </div>
          </div>

          {statusMessage && (
            <div
              className={`px-3 py-2 rounded-xl text-xs flex items-center gap-2 border ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {statusMessage.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}
        </div>

        {/* Search & Source Filter Toolbar */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickText(lang, {
                en: 'Search cloud or local projects...',
                hi: 'क्लाउड या लोकल डिज़ाइन खोजें...',
                bn: 'ক্লাউড বা লোকাল ডিজাইন খুঁজুন...',
              })}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 p-1 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                filterTab === 'all' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'All', hi: 'सभी', bn: 'সব' })}
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('cloud')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer ${
                filterTab === 'cloud'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Cloud className="w-3 h-3" />
              <span>
                {pickText(lang, { en: 'Cloud', hi: 'क्लाउड', bn: 'ক্লাউড' })} ({cloudDocs.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('local')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer ${
                filterTab === 'local'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <HardDrive className="w-3 h-3" />
              <span>
                {pickText(lang, { en: 'Device', hi: 'डिवाइस', bn: 'ডিভাইস' })} ({localEntries.length})
              </span>
            </button>
          </div>
        </div>

        {/* Saved Projects List */}
        <div className="flex-1 overflow-y-auto p-6">
          {cloudLoading && filterTab === 'cloud' ? (
            <div className="py-12 text-center space-y-2 text-slate-400 text-xs">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-400 mx-auto" />
              <p>
                {pickText(lang, {
                  en: 'Loading your Cloud projects...',
                  hi: 'आपके क्लाउड प्रोजेक्ट लोड हो रहे हैं...',
                  bn: 'আপনার ক্লাউড প্রজেক্ট লোড হচ্ছে...',
                })}
              </p>
            </div>
          ) : mergedCards.length === 0 ? (
            <div className="py-12 px-4 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/50 space-y-3">
              <FolderOpen className="w-10 h-10 text-slate-500 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-200">
                  {pickText(lang, {
                    en: 'No saved projects in this view yet',
                    hi: 'अभी यहाँ कोई सेव प्रोजेक्ट नहीं है',
                    bn: 'এখানে এখনো কোনো সেভ করা ডিজাইন নেই',
                  })}
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {pickText(lang, {
                    en: 'Click "Save to Cloud" above to store your canvas in your MPR Hub account and edit it later from any device.',
                    hi: 'अपने डिज़ाइन को अकाउंट में सेव करने के लिए ऊपर "क्लाउड में सेव" पर क्लिक करें।',
                    bn: 'আপনার অ্যাকাউন্টে ডিজাইন সেভ করতে উপরে "ক্লাউডে সেভ করুন" বাটনে ক্লিক করুন।',
                  })}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {mergedCards.map((item) => {
                const bgStyle =
                  item.project.background.gradient ||
                  item.project.background.color ||
                  '#0F172A';
                const isActive =
                  sanitizeFirestoreProjectId(item.id) ===
                  sanitizeFirestoreProjectId(currentProject.id);
                const cardKey = `${item.source}:${item.id}`;

                return (
                  <div
                    key={cardKey}
                    className={`rounded-2xl border bg-slate-950 overflow-hidden flex flex-col justify-between transition-all ${
                      isActive ? 'border-amber-400' : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* Preview Banner */}
                    <div
                      onClick={() => {
                        onLoadProject(JSON.parse(JSON.stringify(item.project)));
                        onClose();
                      }}
                      className="h-28 p-3 flex flex-col justify-between cursor-pointer relative overflow-hidden"
                      style={{ background: bgStyle }}
                    >
                      {item.project.background.imageUrl && (
                        <img
                          src={item.project.background.imageUrl}
                          alt={item.title}
                          className="absolute inset-0 w-full h-full object-cover opacity-70"
                        />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-1 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-black/65 text-white font-mono">
                          {item.project.width}×{item.project.height}
                        </span>
                        <div className="flex items-center gap-1">
                          {item.source === 'cloud' ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/85 text-slate-950 font-bold flex items-center gap-0.5">
                              <Cloud className="w-2.5 h-2.5" />
                              <span>Cloud</span>
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-200 font-semibold flex items-center gap-0.5">
                              <HardDrive className="w-2.5 h-2.5" />
                              <span>Local</span>
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-black/65 text-amber-300 font-semibold uppercase">
                            {item.project.mode}
                          </span>
                        </div>
                      </div>
                      <div className="relative z-10 bg-black/65 backdrop-blur-sm px-2 py-1 rounded text-xs font-bold text-white truncate">
                        {item.title}
                      </div>
                    </div>

                    {/* Metadata & Actions */}
                    <div className="p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="flex items-center gap-1 font-mono tabular-nums">
                          <Layers className="w-3 h-3 text-amber-400" />
                          <span>{item.project.layers.length} layers</span>
                        </span>
                        <span className="flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          <span>{new Date(item.updatedAtMs).toLocaleDateString()}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadProject(JSON.parse(JSON.stringify(item.project)));
                            onClose();
                          }}
                          className="flex-1 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          {pickText(lang, { en: 'Open & Edit', hi: 'खोलें व एडिट', bn: 'খুলে এডিট করুন' })}
                        </button>

                        {item.source === 'local' && !item.hasCloudCopy && canUseCloud && (
                          <button
                            type="button"
                            disabled={syncingId === item.id || !isOnline}
                            onClick={() => void handleUploadLocalToCloud(item)}
                            className="p-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 rounded-lg cursor-pointer disabled:opacity-50"
                            title={pickText(lang, {
                              en: 'Upload this local design to Cloud Account',
                              hi: 'क्लाउड अकाउंट में अपलोड करें',
                              bn: 'ক্লাউড অ্যাকাউন্টে আপলোড করুন',
                            })}
                          >
                            {syncingId === item.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CloudUpload className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={deletingKey === cardKey}
                          onClick={() => void handleDeleteCard(item)}
                          className="p-1.5 bg-slate-900 hover:bg-rose-500/20 border border-slate-800 text-rose-400 rounded-lg cursor-pointer disabled:opacity-50"
                          title={
                            item.source === 'cloud'
                              ? 'Delete from Cloud Account'
                              : 'Delete from Device'
                          }
                        >
                          {deletingKey === cardKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
