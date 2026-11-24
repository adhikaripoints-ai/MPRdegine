import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  FolderOpen,
  Save,
  Trash2,
  Copy,
  Download,
  Upload,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
} from 'lucide-react';
import { DesignProject } from '../types/design';
import { useLanguage, pickText } from '../i18n/LanguageContext';

export interface SavedDesignEntry {
  id: string;
  title: string;
  updatedAt: string;
  project: DesignProject;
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
  const [entries, setEntries] = useState<SavedDesignEntry[]>([]);
  const [projectName, setProjectName] = useState(currentProject.title || 'My Bharat Design');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEntries(readLibrary());
      setProjectName(currentProject.title || 'My Bharat Design');
      setStatusMessage(null);
    }
  }, [isOpen, currentProject.title]);

  if (!isOpen) return null;

  const persistEntries = (next: SavedDesignEntry[]): boolean => {
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(next));
      setEntries(next);
      return true;
    } catch {
      setStatusMessage({
        type: 'err',
        text: pickText(lang, {
          en: 'Browser storage full. Export a .bharat.json backup or delete older designs.',
          hi: 'ब्राउज़र स्टोरेज भर गया है। कृपया .bharat.json बैकअप लें या पुराने डिज़ाइन हटाएँ।',
          bn: 'ব্রাউজার স্টোরেজ পূর্ণ। .bharat.json ব্যাকআপ ডাউনলোড করুন অথবা পুরোনো ডিজাইন ডিলিট করুন।',
        }),
      });
      return false;
    }
  };

  const handleSaveCurrent = () => {
    const cleanTitle = projectName.trim() || 'Untitled Design';
    const clonedProject: DesignProject = {
      ...JSON.parse(JSON.stringify(currentProject)),
      title: cleanTitle,
    };

    const existingIdx = entries.findIndex((e) => e.id === currentProject.id);
    const newEntry: SavedDesignEntry = {
      id: currentProject.id,
      title: cleanTitle,
      updatedAt: new Date().toISOString(),
      project: clonedProject,
    };

    const next =
      existingIdx >= 0
        ? [newEntry, ...entries.filter((e) => e.id !== currentProject.id)]
        : [newEntry, ...entries];

    if (persistEntries(next)) {
      onRenameCurrentTitle?.(cleanTitle);
      setStatusMessage({
        type: 'ok',
        text: pickText(lang, {
          en: `Saved "${cleanTitle}" to My Designs library.`,
          hi: `"${cleanTitle}" सफलतापूर्वक सेव हो गया।`,
          bn: `"${cleanTitle}" আপনার ডিজাইন লাইব্রেরিতে সেভ হয়েছে।`,
        }),
      });
    }
  };

  const handleSaveAsNewCopy = () => {
    const cleanTitle = `${projectName.trim() || 'Design'} Copy`;
    const newId = `proj-${Date.now()}`;
    const clonedProject: DesignProject = {
      ...JSON.parse(JSON.stringify(currentProject)),
      id: newId,
      title: cleanTitle,
    };
    const newEntry: SavedDesignEntry = {
      id: newId,
      title: cleanTitle,
      updatedAt: new Date().toISOString(),
      project: clonedProject,
    };
    if (persistEntries([newEntry, ...entries])) {
      setStatusMessage({
        type: 'ok',
        text: pickText(lang, {
          en: `Saved new copy "${cleanTitle}".`,
          hi: `नई कॉपी "${cleanTitle}" सेव हो गई।`,
          bn: `নতুন কপি "${cleanTitle}" সেভ হয়েছে।`,
        }),
      });
    }
  };

  const handleDeleteEntry = (id: string) => {
    const next = entries.filter((e) => e.id !== id);
    persistEntries(next);
  };

  const handleExportJsonFile = (targetProject: DesignProject) => {
    const payload = {
      format: 'bharat-design-project-v1',
      exportedAt: new Date().toISOString(),
      project: targetProject,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (targetProject.title || 'bharat-design').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = url;
    a.download = `${safeName}.bharat.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        const importedProject: DesignProject | undefined = parsed?.project || parsed;
        if (
          !importedProject ||
          typeof importedProject.width !== 'number' ||
          typeof importedProject.height !== 'number' ||
          !importedProject.background ||
          !Array.isArray(importedProject.layers)
        ) {
          throw new Error('Invalid project structure');
        }

        const readyProject: DesignProject = {
          ...importedProject,
          id: `proj-${Date.now()}`,
          title: importedProject.title || file.name.replace(/\.bharat\.json$|\.json$/i, ''),
        };

        const entry: SavedDesignEntry = {
          id: readyProject.id,
          title: readyProject.title,
          updatedAt: new Date().toISOString(),
          project: readyProject,
        };
        persistEntries([entry, ...entries]);
        onLoadProject(readyProject);
        onClose();
      } catch {
        setStatusMessage({
          type: 'err',
          text: pickText(lang, {
            en: 'Invalid .bharat.json file. Please select a valid Bharat Design backup.',
            hi: 'अमान्य .bharat.json फ़ाइल। कृपया सही बैकअप फ़ाइल चुनें।',
            bn: 'অকার্যকর .bharat.json ফাইল। সঠিক ব্যাকআপ ফাইল নির্বাচন করুন।',
          }),
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filteredEntries = entries.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                {pickText(lang, {
                  en: 'My Saved Designs & Project Backup',
                  hi: 'मेरे सेव डिज़ाइन व प्रोजेक्ट बैकअप',
                  bn: 'আমার সেভ করা ডিজাইন ও ব্যাকআপ',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Save multiple client projects locally and export/import portable .bharat.json backups.',
                  hi: 'कई क्लाइंट प्रोजेक्ट सेव करें और .bharat.json फ़ाइल के रूप में बैकअप लें।',
                  bn: 'একাধিক ক্লায়েন্টের ডিজাইন সেভ করে রাখুন এবং .bharat.json ফাইল এক্সপোর্ট/ইমপোর্ট করুন।',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors"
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveCurrent}
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{pickText(lang, { en: 'Save Project', hi: 'प्रोजेक्ट सेव करें', bn: 'সেভ করুন' })}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveAsNewCopy}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Save as a separate new copy"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{pickText(lang, { en: 'Save Copy', hi: 'नई कॉपी', bn: 'নতুন কপি' })}</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportJsonFile(currentProject)}
                className="px-3 py-2 bg-slate-950 border border-slate-700 hover:border-emerald-400 text-emerald-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Download .bharat.json project file"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.bharat.json</span>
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

        {/* Search & Import Toolbar */}
        <div className="px-6 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickText(lang, {
                en: 'Search saved projects...',
                hi: 'सेव डिज़ाइन खोजें...',
                bn: 'সেভ করা ডিজাইন খুঁজুন...',
              })}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.bharat.json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 bg-slate-950 border border-slate-700 hover:border-amber-400 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {pickText(lang, { en: 'Import .bharat.json', hi: '.bharat.json खोलें', bn: 'ফাইল ইমপোর্ট' })}
              </span>
            </button>
          </div>
        </div>

        {/* Saved Projects List */}
        <div className="flex-1 overflow-y-auto p-6">
          {filteredEntries.length === 0 ? (
            <div className="py-12 px-4 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/50 space-y-3">
              <FolderOpen className="w-10 h-10 text-slate-500 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-200">
                  {entries.length === 0
                    ? pickText(lang, {
                        en: 'No saved projects yet',
                        hi: 'अभी कोई प्रोजेक्ट सेव नहीं है',
                        bn: 'এখনো কোনো ডিজাইন সেভ করা হয়নি',
                      })
                    : pickText(lang, {
                        en: 'No matching projects found',
                        hi: 'कोई मिलता-जुलता डिज़ाइन नहीं मिला',
                        bn: 'কোনো মিল থাকা ডিজাইন পাওয়া যায়নি',
                      })}
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {pickText(lang, {
                    en: 'Click "Save Project" above to store your active canvas here, or import a .bharat.json backup file.',
                    hi: 'अपना वर्तमान कैनवास सेव करने के लिए ऊपर "प्रोजेक्ट सेव करें" पर क्लिक करें।',
                    bn: 'আপনার বর্তমান ক্যানভাস সংরক্ষণ করতে উপরে "সেভ করুন" বাটনে ক্লিক করুন।',
                  })}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredEntries.map((item) => {
                const bgStyle =
                  item.project.background.gradient ||
                  item.project.background.color ||
                  '#0F172A';
                const isActive = item.id === currentProject.id;

                return (
                  <div
                    key={item.id}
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
                      <div className="relative z-10 flex items-center justify-between text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-black/60 text-white font-mono">
                          {item.project.width}×{item.project.height}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-black/60 text-amber-300 font-semibold uppercase">
                          {item.project.mode}
                        </span>
                      </div>
                      <div className="relative z-10 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-xs font-bold text-white truncate">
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
                          <span>{new Date(item.updatedAt).toLocaleDateString()}</span>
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
                          {pickText(lang, { en: 'Open', hi: 'खोलें', bn: 'খুলুন' })}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportJsonFile(item.project)}
                          className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-emerald-300 rounded-lg cursor-pointer"
                          title="Export .bharat.json"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(item.id)}
                          className="p-1.5 bg-slate-900 hover:bg-rose-500/20 border border-slate-800 text-rose-400 rounded-lg cursor-pointer"
                          title="Delete saved project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
