import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  DesignMode,
  DesignProject,
  DesignLayer,
  TextLayer,
  MotifLayer,
  ShapeLayer,
  ImageLayer,
  QrCodeLayer,
  BackgroundConfig,
  CuratedTemplate,
  AspectPreset,
} from './types/design';
import { CURATED_TEMPLATES } from './data/templates';
import { useDesignHistory } from './hooks/useDesignHistory';
import { Header } from './components/Header';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { LayersPanel } from './components/LayersPanel';
import { LayerInspector } from './components/LayerInspector';
import { AiImageModal } from './components/AiImageModal';
import { AiCopyAssistantModal, CopySuggestionPayload } from './components/AiCopyAssistantModal';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { ExportModal } from './components/ExportModal';
import { BannerWizardModal } from './components/BannerWizardModal';
import { LogoWizardModal } from './components/LogoWizardModal';
import { AdWizardModal } from './components/AdWizardModal';
import { IdCardWizardModal } from './components/IdCardWizardModal';
import { CertificateInviteWizardModal } from './components/CertificateInviteWizardModal';
import { SavedProjectsModal } from './components/SavedProjectsModal';
import { HomeDashboardModal } from './components/HomeDashboardModal';
import { QrCodeModal } from './components/QrCodeModal';
import { PricingModal } from './components/PricingModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { UserPanelModal } from './components/UserPanelModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { ModerationLockOverlay } from './components/ModerationLockOverlay';
import { StrictAccessGateOverlay } from './components/StrictAccessGateOverlay';
import { FeedbackModal } from './components/FeedbackModal';
import { PdfStudioModal } from './components/PdfStudioModal';
import { PhotoStudioModal } from './components/PhotoStudioModal';
import { AudioStudioModal } from './components/AudioStudioModal';
import { BusinessSuiteModal } from './components/BusinessSuiteModal';
import { DatingConnectModal } from './components/DatingConnectModal';
import { CustomPrintModal } from './components/CustomPrintModal';
import { CreatorStudioModal } from './components/CreatorStudioModal';
import { MobileBottomNav, MobileTab } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useLanguage, UI_TRANSLATIONS, pickText } from './i18n/LanguageContext';
import { useSubscription } from './contexts/SubscriptionContext';
import { useAuth } from './contexts/AuthContext';
import {
  containsXssOrInjection,
  reportSecurityAlert,
  sanitizeUploadedSvg,
} from './utils/securityShield';
import {
  X,
  Sparkles,
  Building2,
  Shield,
  Megaphone,
  LayoutTemplate,
  Wand2,
  QrCode,
  Crown,
  UserCheck,
  ShieldAlert,
  IdCard,
  Award,
  FolderOpen,
  MessageSquareHeart,
  FileText,
  SlidersHorizontal,
  AudioLines,
  BarChart3,
  Heart,
  Shirt,
  Clapperboard,
} from 'lucide-react';

const AUTOSAVE_STORAGE_KEY = 'bharat_design_autosave_v1';

function buildStarterProject(): DesignProject {
  const initialTemplate = CURATED_TEMPLATES[0];
  return {
    id: 'proj-1',
    title: 'MPR-Studio-Banner',
    width: initialTemplate.width,
    height: initialTemplate.height,
    mode: 'banner',
    background: { ...initialTemplate.background },
    layers: JSON.parse(JSON.stringify(initialTemplate.layers)),
    selectedLayerId: initialTemplate.layers[3]?.id || null,
  };
}

function loadSavedProject(): DesignProject {
  try {
    const raw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DesignProject;
      if (
        parsed &&
        typeof parsed.width === 'number' &&
        typeof parsed.height === 'number' &&
        parsed.background &&
        Array.isArray(parsed.layers)
      ) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupted storage and start fresh
  }
  return buildStarterProject();
}

export default function App() {
  const { lang, t } = useLanguage();
  const {
    isPaidPro,
    isTrialActive,
    hasToolAccess,
    accessGateState,
    openPricing,
  } = useSubscription();
  const { userProfile, isAdmin, openUserPanel, openAdminPanel } = useAuth();
  const [currentMode, setCurrentMode] = useState<DesignMode>('banner');
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Modals state
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [isBannerWizardOpen, setIsBannerWizardOpen] = useState(false);
  const [isLogoWizardOpen, setIsLogoWizardOpen] = useState(false);
  const [isAdWizardOpen, setIsAdWizardOpen] = useState(false);
  const [isIdCardWizardOpen, setIsIdCardWizardOpen] = useState(false);
  const [isCertificateWizardOpen, setIsCertificateWizardOpen] = useState(false);
  const [isSavedProjectsOpen, setIsSavedProjectsOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isPdfStudioOpen, setIsPdfStudioOpen] = useState(false);
  const [isPhotoStudioOpen, setIsPhotoStudioOpen] = useState(false);
  const [isAudioStudioOpen, setIsAudioStudioOpen] = useState(false);
  const [audioStudioInitialMode, setAudioStudioInitialMode] = useState<'editor' | 'tts'>('editor');
  const [ttsPrefillText, setTtsPrefillText] = useState<string | undefined>(undefined);
  const [isBusinessSuiteOpen, setIsBusinessSuiteOpen] = useState(false);
  const [isDatingConnectOpen, setIsDatingConnectOpen] = useState(false);
  const [isCustomPrintOpen, setIsCustomPrintOpen] = useState(false);
  const [isCreatorStudioOpen, setIsCreatorStudioOpen] = useState(false);
  const [isAiImageOpen, setIsAiImageOpen] = useState(false);
  const [isAiCopyOpen, setIsAiCopyOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isQrCodeOpen, setIsQrCodeOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  // Mobile active drawer state
  const [mobileTab, setMobileTab] = useState<MobileTab>('canvas');

  // Inspect incoming URL query/hash for XSS or prototype injection probes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawUrl = `${window.location.search}${window.location.hash}`;
    if (rawUrl && containsXssOrInjection(decodeURIComponent(rawUrl))) {
      window.history.replaceState(null, '', window.location.pathname);
      void reportSecurityAlert({
        category: 'xss_injection',
        severity: 'critical',
        source: 'client_shield',
        title: 'Malicious URL Script Injection Blocked',
        detail: 'Suspicious script/XSS probe in URL query or hash was stripped immediately.',
        blocked: true,
      });
    }

    const currentCanonicalUrl = `${window.location.origin}${window.location.pathname}`;
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) canonicalEl.setAttribute('href', currentCanonicalUrl);
    const ogUrlEl = document.querySelector('meta[property="og:url"]');
    if (ogUrlEl) ogUrlEl.setAttribute('content', currentCanonicalUrl);
  }, []);

  // Strict hard access gate: auto-close all tool modals immediately if trial expires or user signs out
  useEffect(() => {
    if (hasToolAccess) return;
    setIsDashboardOpen(false);
    setIsBannerWizardOpen(false);
    setIsLogoWizardOpen(false);
    setIsAdWizardOpen(false);
    setIsIdCardWizardOpen(false);
    setIsCertificateWizardOpen(false);
    setIsSavedProjectsOpen(false);
    setIsFeedbackOpen(false);
    setIsPdfStudioOpen(false);
    setIsPhotoStudioOpen(false);
    setIsAudioStudioOpen(false);
    setIsBusinessSuiteOpen(false);
    setIsDatingConnectOpen(false);
    setIsCustomPrintOpen(false);
    setIsCreatorStudioOpen(false);
    setIsAiImageOpen(false);
    setIsAiCopyOpen(false);
    setIsTemplatesOpen(false);
    setIsExportOpen(false);
    setIsQrCodeOpen(false);
    setIsShortcutsOpen(false);
    setMobileTab('canvas');
  }, [hasToolAccess]);

  const guardToolAccess = useCallback(
    (action?: () => void) => {
      if (hasToolAccess) {
        action?.();
        return true;
      }
      if (accessGateState === 'login_required') {
        openUserPanel();
      } else if (accessGateState === 'subscription_required') {
        openPricing(
          pickText(lang, {
            en: 'Your 5-minute trial has expired. Subscribe to a Pro plan to unlock all studio tools.',
            hi: 'आपका 5 मिनट का ट्रायल समाप्त हो गया है। सभी टूल्स अनलॉक करने के लिए प्रो प्लान लें।',
            bn: 'আপনার ৫ মিনিটের ট্রায়াল শেষ হয়ে গেছে। সব টুল আনলক করতে Pro সাবস্ক্রিপশন নিন।',
          })
        );
      }
      return false;
    },
    [hasToolAccess, accessGateState, openUserPanel, openPricing, lang]
  );

  // Full-featured Undo/Redo design history state manager (restores Auto-Saved project)
  const {
    project,
    setProject,
    setProjectLive,
    startDragSnapshot,
    endDragSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useDesignHistory(loadSavedProject());

  const selectedLayer = project.layers.find((l) => l.id === project.selectedLayerId);

  // Auto-save design project to localStorage cleanly (debounced)
  useEffect(() => {
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(project));
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [project]);

  const handleForceSave = useCallback(() => {
    try {
      localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(project));
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, [project]);

  const handleResetProject = useCallback(() => {
    const starter = buildStarterProject();
    setProject(starter);
    setCurrentMode(starter.mode);
    try {
      localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(starter));
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, [setProject]);

  const defaultFontForLang =
    lang === 'hi'
      ? 'Noto Sans Devanagari'
      : lang === 'bn'
      ? 'Noto Sans Bengali'
      : 'Outfit';

  const defaultTextForLang = pickText(lang, {
    en: 'Add Your Text Here',
    hi: 'नया टेक्स्ट यहाँ लिखें',
    bn: 'নতুন লেখা যোগ করুন',
  });

  // Change Aspect Ratio Preset
  const handleChangePreset = (preset: AspectPreset) => {
    setProject((prev) => ({
      ...prev,
      width: preset.width,
      height: preset.height,
    }));
  };

  // Select Layer (uses live update so selection click does not pollute undo history)
  const handleSelectLayer = (layerId: string | null) => {
    setProjectLive((prev) => ({
      ...prev,
      selectedLayerId: layerId,
    }));
    if (layerId && window.innerWidth < 1024) {
      setMobileTab('style');
    }
  };

  // Update a single layer with undo history commit
  const handleUpdateLayer = (updatedLayer: DesignLayer) => {
    setProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === updatedLayer.id ? updatedLayer : l)),
    }));
  };

  // Live layer update for active canvas dragging (smooth 60fps without polluting history)
  const handleLiveUpdateLayer = (updatedLayer: DesignLayer) => {
    setProjectLive((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === updatedLayer.id ? updatedLayer : l)),
    }));
  };

  // Add a new Text Layer
  const handleAddTextLayer = (customProps?: Partial<TextLayer>) => {
    const newId = `text-${Date.now()}`;
    const newLayer: TextLayer = {
      id: newId,
      type: 'text',
      name: customProps?.text?.slice(0, 15) || 'Text Layer',
      x: Math.round(project.width / 2),
      y: Math.round(project.height / 2),
      width: 400,
      height: 60,
      rotation: 0,
      opacity: 1,
      text: customProps?.text || defaultTextForLang,
      fontFamily: customProps?.fontFamily || defaultFontForLang,
      fontSize: customProps?.fontSize || 36,
      fontWeight: customProps?.fontWeight || '700',
      color: customProps?.color || '#FFFFFF',
      textAlign: customProps?.textAlign || 'center',
      letterSpacing: customProps?.letterSpacing ?? 1,
      lineHeight: customProps?.lineHeight || 1.2,
      strokeColor: customProps?.strokeColor,
      strokeWidth: customProps?.strokeWidth,
      hasShadow: customProps?.hasShadow,
      hasBgBadge: customProps?.hasBgBadge,
      bgBadgeColor: customProps?.bgBadgeColor,
      bgBadgeRadius: customProps?.bgBadgeRadius,
    };

    setProject((prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
      selectedLayerId: newId,
    }));
    if (window.innerWidth < 1024) {
      setMobileTab('style');
    }
  };

  // Add an Indic Motif Layer
  const handleAddMotifLayer = (motifKey: string) => {
    const newId = `motif-${Date.now()}`;
    const size = Math.min(Math.round(project.height * 0.25), 180);
    const newLayer: MotifLayer = {
      id: newId,
      type: 'motif',
      name: `Motif ${motifKey}`,
      x: Math.round((project.width - size) / 2),
      y: Math.round((project.height - size) / 2),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
      motifKey,
      fillColor: '#F59E0B',
    };

    setProject((prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
      selectedLayerId: newId,
    }));
  };

  // Add a Shape Layer
  const handleAddShapeLayer = (shapeType: 'rect' | 'circle') => {
    const newId = `shape-${Date.now()}`;
    const size = Math.min(Math.round(project.height * 0.4), 260);
    const newLayer: ShapeLayer = {
      id: newId,
      type: 'shape',
      name: shapeType === 'circle' ? 'Circle Badge' : 'Rect Frame',
      x: Math.round((project.width - size) / 2),
      y: Math.round((project.height - size) / 2),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
      shapeType,
      fillColor: 'transparent',
      strokeColor: '#D97706',
      strokeWidth: 4,
      borderRadius: shapeType === 'rect' ? 16 : 0,
    };

    setProject((prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
      selectedLayerId: newId,
    }));
  };

  // Add a QR Code Layer (UPI payment / WhatsApp / etc.)
  const handleAddQrCodeLayer = (customProps?: Partial<QrCodeLayer>) => {
    const newId = `qr-${Date.now()}`;
    const size = Math.min(Math.round(project.height * 0.35), 220);
    const defaultQrLabel = pickText(lang, {
      en: 'Scan to Pay (UPI)',
      hi: 'स्कैन करके पेमेंट करें',
      bn: 'স্ক্যান করে পেমেন্ট করুন',
    });

    const newLayer: QrCodeLayer = {
      id: newId,
      type: 'qrcode',
      name: customProps?.name || 'UPI QR Code',
      x: Math.round((project.width - size) / 2),
      y: Math.round((project.height - size) / 2),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
      content: customProps?.content || 'upi://pay?pa=bharatdesign@upi&pn=Bharat%20Design&cu=INR',
      qrType: customProps?.qrType || 'upi',
      upiVpa: customProps?.upiVpa,
      upiName: customProps?.upiName,
      fgColor: customProps?.fgColor || '#0F172A',
      bgColor: customProps?.bgColor || '#FFFFFF',
      badgeLabel: customProps?.badgeLabel ?? defaultQrLabel,
      centerIcon: customProps?.centerIcon || 'upi',
    };

    setProject((prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
      selectedLayerId: newId,
    }));
    if (window.innerWidth < 1024) {
      setMobileTab('style');
    }
  };

  // Reorder layers in stack
  const handleReorderLayers = (startIndex: number, endIndex: number) => {
    setProject((prev) => {
      const copy = [...prev.layers];
      const [removed] = copy.splice(startIndex, 1);
      copy.splice(endIndex, 0, removed);
      return { ...prev, layers: copy };
    });
  };

  // Toggle Visibility
  const handleToggleVisibility = (layerId: string) => {
    setProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === layerId ? { ...l, visible: l.visible === false } : l)),
    }));
  };

  // Toggle Lock
  const handleToggleLock = (layerId: string) => {
    setProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === layerId ? { ...l, locked: !l.locked } : l)),
    }));
  };

  // Delete Layer
  const handleDeleteLayer = (layerId: string) => {
    setProject((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => l.id !== layerId),
      selectedLayerId: prev.selectedLayerId === layerId ? null : prev.selectedLayerId,
    }));
  };

  // Duplicate Layer
  const handleDuplicateLayer = (layerId: string) => {
    const layer = project.layers.find((l) => l.id === layerId);
    if (!layer) return;

    const dup: DesignLayer = {
      ...JSON.parse(JSON.stringify(layer)),
      id: `${layer.type}-${Date.now()}`,
      name: `${layer.name} (Copy)`,
      x: layer.x + 30,
      y: layer.y + 30,
    };

    setProject((prev) => ({
      ...prev,
      layers: [...prev.layers, dup],
      selectedLayerId: dup.id,
    }));
  };

  // Update Background
  const handleUpdateBackground = (bg: BackgroundConfig) => {
    setProject((prev) => ({
      ...prev,
      background: bg,
    }));
  };

  // Apply Generated Image as Background
  const handleApplyAsBackground = (imageUrl: string) => {
    setProject((prev) => ({
      ...prev,
      background: {
        ...prev.background,
        type: 'ai-image',
        imageUrl,
        scrimOpacity: Math.max(prev.background.scrimOpacity || 0, 0.45),
        scrimColor: '#000000',
      },
    }));
  };

  // Add Generated or Uploaded Image as Layer
  const handleAddAsImageLayer = (imageUrl: string, customName?: string) => {
    const newId = `img-${Date.now()}`;
    const size = Math.min(Math.round(project.height * 0.5), 320);
    const newLayer: ImageLayer = {
      id: newId,
      type: 'image',
      name: customName || 'Image Element',
      x: Math.round((project.width - size) / 2),
      y: Math.round((project.height - size) / 2),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
      src: imageUrl,
    };

    setProject((prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
      selectedLayerId: newId,
    }));
  };

  // Upload Local Image (strictly validated & SVG-sanitized)
  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowedTypes = new Set([
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
      'image/svg+xml',
    ]);

    if (!allowedTypes.has(file.type) || file.size > 15 * 1024 * 1024) {
      if (!allowedTypes.has(file.type)) {
        void reportSecurityAlert({
          category: 'tamper_attempt',
          severity: 'medium',
          source: 'client_shield',
          title: 'Unsupported File Upload Blocked',
          detail: `Blocked non-image file upload type "${file.type || 'unknown'}" (${file.name.slice(0, 60)}).`,
          blocked: true,
        });
      }
      return;
    }

    if (file.type === 'image/svg+xml') {
      const textReader = new FileReader();
      textReader.onload = (ev) => {
        const rawSvg = typeof ev.target?.result === 'string' ? ev.target.result : '';
        if (!rawSvg) return;
        const { safeSvg, hadThreat } = sanitizeUploadedSvg(rawSvg);
        if (hadThreat) {
          void reportSecurityAlert({
            category: 'xss_injection',
            severity: 'high',
            source: 'client_shield',
            title: 'Malicious Script Stripped From Uploaded SVG',
            detail: `Neutralized embedded script/event payload inside SVG "${file.name.slice(0, 60)}".`,
            blocked: true,
          });
        }
        const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}`;
        handleAddAsImageLayer(encoded);
      };
      textReader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        handleAddAsImageLayer(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  // Apply Curated Template
  const handleSelectTemplate = (template: CuratedTemplate) => {
    setProject({
      id: `proj-${Date.now()}`,
      title: template.title,
      width: template.width,
      height: template.height,
      mode: template.category,
      background: JSON.parse(JSON.stringify(template.background)),
      layers: JSON.parse(JSON.stringify(template.layers)),
      selectedLayerId: template.layers[0]?.id || null,
    });
    setCurrentMode(template.category);
    setMobileTab('canvas');
  };

  const handleSelectTemplateById = (templateId: string) => {
    const found = CURATED_TEMPLATES.find((tpl) => tpl.id === templateId) || CURATED_TEMPLATES[0];
    handleSelectTemplate(found);
  };

  // Apply Wizard Generated Banner
  const handleApplyBanner = (bannerData: Partial<DesignProject>) => {
    setProject((prev) => ({
      ...prev,
      ...bannerData,
      id: `banner-${Date.now()}`,
    } as DesignProject));
    setCurrentMode('banner');
    setMobileTab('canvas');
  };

  // Apply Wizard Generated Logo
  const handleApplyLogo = (logoData: Partial<DesignProject>) => {
    setProject((prev) => ({
      ...prev,
      ...logoData,
      id: `logo-${Date.now()}`,
    } as DesignProject));
    setCurrentMode('logo');
    setMobileTab('canvas');
  };

  // Apply Wizard Generated Ad
  const handleApplyAd = (adData: Partial<DesignProject>) => {
    setProject((prev) => ({
      ...prev,
      ...adData,
      id: `ad-${Date.now()}`,
    } as DesignProject));
    setCurrentMode('advertisement');
    setMobileTab('canvas');
  };

  // Apply Wizard Generated ID Card / Badge / ATM Visiting Card
  const handleApplyIdCard = (cardData: Partial<DesignProject>) => {
    setProject((prev) => ({
      ...prev,
      ...cardData,
      id: `icard-${Date.now()}`,
    } as DesignProject));
    setCurrentMode('icard');
    setMobileTab('canvas');
  };

  // Apply Wizard Generated Certificate / Invitation Card
  const handleApplyCertificate = (certData: Partial<DesignProject>) => {
    setProject((prev) => ({
      ...prev,
      ...certData,
      id: `cert-${Date.now()}`,
    } as DesignProject));
    setCurrentMode('certificate');
    setMobileTab('canvas');
  };

  // Apply Creator Studio Thumbnail to Main Canvas Workspace
  const handleApplyThumbnailProject = (thumbProject: DesignProject) => {
    setProject(thumbProject);
    setCurrentMode('advertisement');
    setMobileTab('canvas');
  };

  // Send Generated Video Script straight to Text-to-Audio Voiceover Studio
  const handleSendScriptToVoiceover = (scriptText: string) => {
    setTtsPrefillText(scriptText);
    setAudioStudioInitialMode('tts');
    setIsAudioStudioOpen(true);
  };

  // Load Saved Project from My Designs Library
  const handleLoadSavedProject = (loaded: DesignProject) => {
    setProject(loaded);
    setCurrentMode(loaded.mode || 'banner');
    setMobileTab('canvas');
  };

  const handleRenameCurrentTitle = (newTitle: string) => {
    setProjectLive((prev) => ({
      ...prev,
      title: newTitle,
    }));
  };

  // Apply Trilingual AI Copy to Design Layers
  const handleApplyAiCopy = (data: CopySuggestionPayload) => {
    const targetHeadline = data.headlineLocal || data.headlineBengali || data.headlineEnglish;
    const targetTagline = data.taglineLocal || data.taglineBengali || '';
    const copyFont =
      data.language === 'hi'
        ? 'Noto Sans Devanagari'
        : data.language === 'bn'
        ? 'Hind Siliguri'
        : data.language === 'en'
        ? 'Outfit'
        : undefined;

    setProject((prev) => {
      const updatedLayers = prev.layers.map((l) => {
        if (l.type !== 'text') return l;
        const textLayer = l as TextLayer;
        const nameLower = textLayer.name.toLowerCase();
        const fontOverride = copyFont ? { fontFamily: copyFont } : {};

        if (nameLower.includes('shop') || nameLower.includes('brand') || nameLower.includes('title')) {
          return { ...textLayer, text: data.businessName, ...fontOverride };
        }
        if (nameLower.includes('headline') || nameLower.includes('specialties')) {
          return { ...textLayer, text: targetHeadline, ...fontOverride };
        }
        if (nameLower.includes('tagline') || nameLower.includes('kicker') || nameLower.includes('welcome')) {
          return { ...textLayer, text: targetTagline, ...fontOverride };
        }
        if (nameLower.includes('offer') || nameLower.includes('discount') || nameLower.includes('badge')) {
          return { ...textLayer, text: data.offerBadge, ...fontOverride };
        }
        if (nameLower.includes('price')) {
          return { ...textLayer, text: data.priceText, ...fontOverride };
        }
        if (nameLower.includes('contact') || nameLower.includes('store') || nameLower.includes('location')) {
          return { ...textLayer, text: data.contactText, ...fontOverride };
        }
        return l;
      });

      return {
        ...prev,
        layers: updatedLayers,
      };
    });
    setMobileTab('canvas');
  };

  // Keyboard shortcuts for layer delete, duplicate, nudge, save, export & help
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hasToolAccess) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().includes('MAC');
      const isModifier = isMac ? e.metaKey : e.ctrlKey;
      const keyLower = e.key.toLowerCase();

      if (isModifier && keyLower === 's') {
        e.preventDefault();
        handleForceSave();
        return;
      }

      if (isModifier && keyLower === 'e') {
        e.preventDefault();
        guardToolAccess(() => setIsExportOpen(true));
        return;
      }

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        guardToolAccess(() => setIsShortcutsOpen((prev) => !prev));
        return;
      }

      if (e.key === 'Escape') {
        if (isShortcutsOpen) {
          setIsShortcutsOpen(false);
        } else if (project.selectedLayerId) {
          handleSelectLayer(null);
        }
        return;
      }

      if (isModifier && keyLower === 'd' && selectedLayer) {
        e.preventDefault();
        handleDuplicateLayer(selectedLayer.id);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayer && !selectedLayer.locked) {
        e.preventDefault();
        handleDeleteLayer(selectedLayer.id);
        return;
      }

      if (
        selectedLayer &&
        !selectedLayer.locked &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        handleUpdateLayer({
          ...selectedLayer,
          x: selectedLayer.x + dx,
          y: selectedLayer.y + dy,
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasToolAccess,
    guardToolAccess,
    selectedLayer,
    project.selectedLayerId,
    isShortcutsOpen,
    handleForceSave,
  ]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 font-sans">
      {/* Top Bar Header */}
      <Header
        currentMode={currentMode}
        onOpenDashboard={() => guardToolAccess(() => setIsDashboardOpen(true))}
        onOpenPhotoGen={() => guardToolAccess(() => setIsAiImageOpen(true))}
        onOpenBannerWizard={() => guardToolAccess(() => setIsBannerWizardOpen(true))}
        onOpenLogoWizard={() => guardToolAccess(() => setIsLogoWizardOpen(true))}
        onOpenAdWizard={() => guardToolAccess(() => setIsAdWizardOpen(true))}
        onOpenIdCardWizard={() => guardToolAccess(() => setIsIdCardWizardOpen(true))}
        onOpenCertificateWizard={() => guardToolAccess(() => setIsCertificateWizardOpen(true))}
        onOpenSavedProjects={() => guardToolAccess(() => setIsSavedProjectsOpen(true))}
        onOpenFeedback={() => guardToolAccess(() => setIsFeedbackOpen(true))}
        onOpenPdfStudio={() => guardToolAccess(() => setIsPdfStudioOpen(true))}
        onOpenPhotoStudio={() => guardToolAccess(() => setIsPhotoStudioOpen(true))}
        onOpenAudioStudio={() =>
          guardToolAccess(() => {
            setAudioStudioInitialMode('editor');
            setIsAudioStudioOpen(true);
          })
        }
        onOpenBusinessSuite={() => guardToolAccess(() => setIsBusinessSuiteOpen(true))}
        onOpenDatingConnect={() => guardToolAccess(() => setIsDatingConnectOpen(true))}
        onOpenCustomPrint={() => guardToolAccess(() => setIsCustomPrintOpen(true))}
        onOpenCreatorStudio={() => guardToolAccess(() => setIsCreatorStudioOpen(true))}
        onOpenTemplates={() => guardToolAccess(() => setIsTemplatesOpen(true))}
        onOpenAiCopy={() => guardToolAccess(() => setIsAiCopyOpen(true))}
        onOpenQrGenerator={() => guardToolAccess(() => setIsQrCodeOpen(true))}
        onOpenExport={() => guardToolAccess(() => setIsExportOpen(true))}
      />

      {/* Main Studio Body */}
      <main className="flex-1 flex overflow-hidden relative pb-14 lg:pb-0">
        {/* Left Layers Panel */}
        <div
          className={`
            fixed lg:static inset-y-0 left-0 z-30 w-full sm:w-80 lg:w-72 bg-slate-900/95 lg:bg-transparent transition-transform duration-200
            ${mobileTab === 'layers' ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
            ${mobileTab === 'layers' ? 'block' : 'hidden lg:block'}
          `}
        >
          <div className="h-full flex flex-col">
            {/* Mobile drawer header */}
            <div className="lg:hidden flex items-center justify-between p-3.5 border-b border-slate-800 bg-slate-950">
              <span className="text-xs font-bold text-white">
                {t(UI_TRANSLATIONS.mobileNav.layersDrawerTitle)}
              </span>
              <button
                onClick={() => setMobileTab('canvas')}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <LayersPanel
                project={project}
                onSelectLayer={handleSelectLayer}
                onAddTextLayer={handleAddTextLayer}
                onAddMotifLayer={handleAddMotifLayer}
                onAddShapeLayer={handleAddShapeLayer}
                onOpenQrGenerator={() => setIsQrCodeOpen(true)}
                onReorderLayers={handleReorderLayers}
                onToggleVisibility={handleToggleVisibility}
                onToggleLock={handleToggleLock}
                onDeleteLayer={handleDeleteLayer}
                onOpenAiGenerator={() => guardToolAccess(() => setIsAiImageOpen(true))}
                onChangePreset={handleChangePreset}
                onUploadImage={handleUploadImage}
                onUndo={undo}
                onRedo={redo}
                canUndo={canUndo}
                canRedo={canRedo}
              />
            </div>
          </div>
        </div>

        {/* Central Live Interactive Canvas / SVG Workspace */}
        <div className="flex-1 h-full overflow-hidden flex flex-col">
          <CanvasWorkspace
            project={project}
            onSelectLayer={handleSelectLayer}
            onUpdateLayer={handleUpdateLayer}
            onLiveUpdateLayer={handleLiveUpdateLayer}
            onDragStart={startDragSnapshot}
            onDragEnd={endDragSnapshot}
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
            saveStatus={saveStatus}
            onForceSave={handleForceSave}
            onOpenShortcuts={() => guardToolAccess(() => setIsShortcutsOpen(true))}
            onOpenExport={() => guardToolAccess(() => setIsExportOpen(true))}
            svgRef={svgRef}
          />
        </div>

        {/* Right Inspector & Trilingual Typography Controls */}
        <div
          className={`
            fixed lg:static inset-y-0 right-0 z-30 w-full sm:w-80 lg:w-80 bg-slate-900/95 lg:bg-transparent transition-transform duration-200
            ${mobileTab === 'style' ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
            ${mobileTab === 'style' ? 'block' : 'hidden lg:block'}
          `}
        >
          <div className="h-full flex flex-col">
            {/* Mobile drawer header */}
            <div className="lg:hidden flex items-center justify-between p-3.5 border-b border-slate-800 bg-slate-950">
              <span className="text-xs font-bold text-white">
                {selectedLayer
                  ? `${t(UI_TRANSLATIONS.mobileNav.styleDrawerPrefix)}: ${selectedLayer.name}`
                  : t(UI_TRANSLATIONS.mobileNav.canvasBgTitle)}
              </span>
              <button
                onClick={() => setMobileTab('canvas')}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <LayerInspector
                project={project}
                onUpdateLayer={handleUpdateLayer}
                onDeleteLayer={handleDeleteLayer}
                onDuplicateLayer={handleDuplicateLayer}
                onUpdateBackground={handleUpdateBackground}
                onOpenAiGenerator={() => guardToolAccess(() => setIsAiImageOpen(true))}
                onReorderLayers={handleReorderLayers}
              />
            </div>
          </div>
        </div>

        {/* Mobile Tools Sheet */}
        {mobileTab === 'tools' && (
          <div className="lg:hidden fixed inset-x-0 bottom-14 z-40 bg-slate-900 border-t border-slate-800 p-4 rounded-t-3xl shadow-2xl space-y-3 animate-in slide-in-from-bottom duration-150 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold text-white">
                {t(UI_TRANSLATIONS.mobileNav.creatorsDrawerTitle)}
              </span>
              <button
                onClick={() => setMobileTab('canvas')}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsAiImageOpen(true);
                }}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-left hover:border-amber-500/50 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.aiPhotoGen)}</div>
                <div className="text-[10px] text-slate-500">MPR AI Engine</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsBannerWizardOpen(true);
                }}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-left hover:border-amber-500/50 transition-colors"
              >
                <Building2 className="w-4 h-4 text-rose-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.bannerMaker)}</div>
                <div className="text-[10px] text-slate-500">EN • हिन्दी • বাংলা</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsLogoWizardOpen(true);
                }}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-left hover:border-amber-500/50 transition-colors"
              >
                <Shield className="w-4 h-4 text-yellow-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.logoMaker)}</div>
                <div className="text-[10px] text-slate-500">Vector SVG & Seal</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsAdWizardOpen(true);
                }}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-left hover:border-amber-500/50 transition-colors"
              >
                <Megaphone className="w-4 h-4 text-emerald-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.adMaker)}</div>
                <div className="text-[10px] text-slate-500">Square & Story Flyers</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsIdCardWizardOpen(true);
                }}
                className="p-3 bg-gradient-to-br from-sky-500/15 to-amber-500/10 border border-sky-500/40 rounded-xl text-left hover:border-sky-400 transition-colors"
              >
                <IdCard className="w-4 h-4 text-sky-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.icardMaker)}</div>
                <div className="text-[10px] text-sky-300">
                  ID · VIP Badge · ATM Card
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsCertificateWizardOpen(true);
                }}
                className="p-3 bg-gradient-to-br from-amber-500/15 to-rose-500/10 border border-amber-500/40 rounded-xl text-left hover:border-amber-400 transition-colors"
              >
                <Award className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.certMaker)}</div>
                <div className="text-[10px] text-amber-300">
                  A4 Cert · Wedding · Puja
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsSavedProjectsOpen(true);
                }}
                className="p-3 bg-slate-950 border border-emerald-500/40 rounded-xl text-left hover:border-emerald-400 transition-colors col-span-2"
              >
                <FolderOpen className="w-4 h-4 text-emerald-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.myDesigns)}</div>
                <div className="text-[10px] text-emerald-300">
                  Save to Cloud Account &amp; Manage Client Designs
                </div>
              </button>

              <PWAInstallButton variant="card" onAfterClick={() => setMobileTab('canvas')} />

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsTemplatesOpen(true);
                }}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-left hover:border-amber-500/50 transition-colors"
              >
                <LayoutTemplate className="w-4 h-4 text-slate-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.templates)}</div>
                <div className="text-[10px] text-slate-500">EN • HI • BN Presets</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsAiCopyOpen(true);
                }}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-left hover:border-amber-500/50 transition-colors"
              >
                <Wand2 className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.copyAssistant)}</div>
                <div className="text-[10px] text-slate-500">Trilingual Ad Copy</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsQrCodeOpen(true);
                }}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-left hover:border-amber-500/50 transition-colors"
              >
                <QrCode className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">{t(UI_TRANSLATIONS.header.qrCode)}</div>
                <div className="text-[10px] text-slate-500">UPI • WhatsApp • Map</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsPdfStudioOpen(true);
                }}
                className="p-3 bg-slate-950 border border-rose-500/40 rounded-xl text-left hover:border-rose-400 transition-colors col-span-2"
              >
                <FileText className="w-4 h-4 text-rose-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'MPR PDF Studio',
                    hi: 'एमपीआर PDF स्टूडियो',
                    bn: 'এম্পিয়ার PDF স্টুডিও',
                  })}
                </div>
                <div className="text-[10px] text-rose-300">
                  Create · Edit Pages · Merge PDFs · e-Sign
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsPhotoStudioOpen(true);
                }}
                className="p-3 bg-slate-950 border border-sky-500/40 rounded-xl text-left hover:border-sky-400 transition-colors col-span-2"
              >
                <SlidersHorizontal className="w-4 h-4 text-sky-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'MPR Photo Studio Editor',
                    hi: 'एमपीआर फ़ोटो स्टूडियो एडिटर',
                    bn: 'এম্পিয়ার ফটো স্টুডিও এডিটর',
                  })}
                </div>
                <div className="text-[10px] text-sky-300">
                  Brightness · Contrast · Warmth · Filters · Crop · Rotate
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setAudioStudioInitialMode('editor');
                  setIsAudioStudioOpen(true);
                }}
                className="p-3 bg-slate-950 border border-emerald-500/40 rounded-xl text-left hover:border-emerald-400 transition-colors"
              >
                <AudioLines className="w-4 h-4 text-emerald-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'MPR Audio Studio',
                    hi: 'एमपीआर ऑडियो स्टूडियो',
                    bn: 'এম্পিয়ার অডিও স্টুডিও',
                  })}
                </div>
                <div className="text-[10px] text-emerald-300">
                  Record · Noise Clean · Trim
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setAudioStudioInitialMode('tts');
                  setIsAudioStudioOpen(true);
                }}
                className="p-3 bg-slate-950 border border-amber-500/40 rounded-xl text-left hover:border-amber-400 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'Text to Audio (AI)',
                    hi: 'टेक्स्ट टू ऑडियो (AI)',
                    bn: 'টেক্সট টু অডিও (AI)',
                  })}
                </div>
                <div className="text-[10px] text-amber-300">
                  BN · HI · EN Voice WAV
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsBusinessSuiteOpen(true);
                }}
                className="p-3 bg-slate-950 border border-amber-500/40 rounded-xl text-left hover:border-amber-400 transition-colors col-span-2"
              >
                <BarChart3 className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'Shop Office & Data Analytics',
                    hi: 'शॉप ऑफिस व डेटा एनालिटिक्स',
                    bn: 'শপ অফিস ও ডেটা অ্যানালিটিক্স',
                  })}
                </div>
                <div className="text-[10px] text-amber-300">
                  Sales Charts · GST Invoice · Stock & Khata · Price Tags
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsCustomPrintOpen(true);
                }}
                className="p-3 bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-amber-500/40 rounded-xl text-left hover:border-amber-400 transition-colors col-span-2"
              >
                <Shirt className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'MPR Hub Print Mart — Custom T-Shirt, Mug & Cover',
                    hi: 'MPR प्रिंट मार्ट — कस्टम टी-शर्ट, मग व कवर',
                    bn: 'MPR প্রিন্ট মার্ট — কাস্টম টি-শার্ট, মগ ও ফোনের কভার',
                  })}
                </div>
                <div className="text-[10px] text-amber-300">
                  Front &amp; Back Print · Unlimited &amp; Text-to-Design AI
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsCreatorStudioOpen(true);
                }}
                className="p-3 bg-gradient-to-br from-rose-500/15 to-amber-500/10 border border-rose-500/40 rounded-xl text-left hover:border-rose-400 transition-colors col-span-2"
              >
                <Clapperboard className="w-4 h-4 text-rose-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'YouTube & Facebook Script, Story & Thumbnail Studio',
                    hi: 'YouTube व Facebook स्क्रिप्ट, कहानी व थंबनेल स्टूडियो',
                    bn: 'YouTube ও Facebook স্ক্রিপ্ট, গল্প ও থাম্বনেল স্টুডিও',
                  })}
                </div>
                <div className="text-[10px] text-rose-300">
                  Scripts · Stories · Voiceover · 16:9 &amp; 9:16 Thumbnails
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsDatingConnectOpen(true);
                }}
                className="p-3 bg-gradient-to-br from-rose-500/15 to-fuchsia-500/10 border border-rose-500/40 rounded-xl text-left hover:border-rose-400 transition-colors col-span-2"
              >
                <Heart className="w-4 h-4 text-rose-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'MPR Connect — Single & Couple Dating + Chat',
                    hi: 'एमपीआर कनेक्ट — सिंगल व कपल डेटिंग + चैट',
                    bn: 'এমপিআর কানেক্ট — সিঙ্গেল ও কাপল ডেটিং + চ্যাট',
                  })}
                </div>
                <div className="text-[10px] text-rose-300">
                  Singles · Couples · Mutual Matches · 1:1, Duo &amp; Group Chat
                </div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  openPricing();
                }}
                className="p-3 bg-gradient-to-br from-amber-500/15 to-rose-500/10 border border-amber-500/40 rounded-xl text-left hover:border-amber-400 transition-colors"
              >
                <Crown className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">
                  {isAdmin
                    ? 'Admin Unlimited'
                    : isPaidPro
                    ? 'Pro Active'
                    : isTrialActive
                    ? '5m Trial Active'
                    : pickText(lang, { en: 'Subscribe Pro', hi: 'प्रो प्लान', bn: 'Pro প্ল্যান' })}
                </div>
                <div className="text-[10px] text-amber-300">Razorpay · ₹99/mo</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  openUserPanel();
                }}
                className="p-3 bg-slate-950 border border-emerald-500/30 rounded-xl text-left hover:border-emerald-400 transition-colors"
              >
                <UserCheck className="w-4 h-4 text-emerald-400 mb-1" />
                <div className="font-bold text-white">
                  {userProfile?.displayName
                    ? userProfile.displayName.split(' ')[0]
                    : pickText(lang, { en: 'User Account', hi: 'यूज़र पैनल', bn: 'ইউজার প্যানেল' })}
                </div>
                <div className="text-[10px] text-emerald-300">Verified Email + PIN</div>
              </button>

              <button
                onClick={() => {
                  setMobileTab('canvas');
                  setIsFeedbackOpen(true);
                }}
                className="p-3 bg-slate-950 border border-amber-500/30 rounded-xl text-left hover:border-amber-400 transition-colors col-span-2"
              >
                <MessageSquareHeart className="w-4 h-4 text-amber-400 mb-1" />
                <div className="font-bold text-white">
                  {pickText(lang, {
                    en: 'Studio Feedback & Replies',
                    hi: 'स्टूडियो फ़ीडबैक व जवाब',
                    bn: 'স্টুডিও ফিডব্যাক ও উত্তর',
                  })}
                </div>
                <div className="text-[10px] text-amber-300">
                  Mood · Rating · Attach Canvas Info · Track Admin Reply
                </div>
              </button>

              {isAdmin && (
                <button
                  onClick={() => {
                    setMobileTab('canvas');
                    openAdminPanel();
                  }}
                  className="p-3 bg-gradient-to-br from-rose-500/20 to-amber-500/10 border border-rose-500/50 rounded-xl text-left hover:border-rose-400 transition-colors col-span-2"
                >
                  <ShieldAlert className="w-4 h-4 text-rose-400 mb-1" />
                  <div className="font-bold text-white">Admin Control Panel & Wallet</div>
                  <div className="text-[10px] text-rose-300">
                    Users · Ban/Block/Kick · Live Subscriptions · Revenue
                  </div>
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={mobileTab}
        onSelectTab={(tab) => guardToolAccess(() => setMobileTab(tab))}
        onOpenExport={() => guardToolAccess(() => setIsExportOpen(true))}
        selectedLayerName={selectedLayer?.name}
      />

      {/* Strict Hard Access Gate (Login Mandatory -> 5m Trial -> Subscription Required; Admin Exempt) */}
      <StrictAccessGateOverlay />

      {/* Home Dashboard Modal */}
      <HomeDashboardModal
        isOpen={isDashboardOpen}
        onClose={() => setIsDashboardOpen(false)}
        onOpenPhotoGen={() => guardToolAccess(() => setIsAiImageOpen(true))}
        onOpenBannerWizard={() => guardToolAccess(() => setIsBannerWizardOpen(true))}
        onOpenLogoWizard={() => guardToolAccess(() => setIsLogoWizardOpen(true))}
        onOpenAdWizard={() => guardToolAccess(() => setIsAdWizardOpen(true))}
        onOpenIdCardWizard={() => guardToolAccess(() => setIsIdCardWizardOpen(true))}
        onOpenCertificateWizard={() => guardToolAccess(() => setIsCertificateWizardOpen(true))}
        onOpenSavedProjects={() => guardToolAccess(() => setIsSavedProjectsOpen(true))}
        onOpenFeedback={() => guardToolAccess(() => setIsFeedbackOpen(true))}
        onOpenPdfStudio={() => guardToolAccess(() => setIsPdfStudioOpen(true))}
        onOpenPhotoStudio={() => guardToolAccess(() => setIsPhotoStudioOpen(true))}
        onOpenAudioStudio={() =>
          guardToolAccess(() => {
            setAudioStudioInitialMode('editor');
            setIsAudioStudioOpen(true);
          })
        }
        onOpenTextToAudio={() =>
          guardToolAccess(() => {
            setAudioStudioInitialMode('tts');
            setIsAudioStudioOpen(true);
          })
        }
        onOpenBusinessSuite={() => guardToolAccess(() => setIsBusinessSuiteOpen(true))}
        onOpenDatingConnect={() => guardToolAccess(() => setIsDatingConnectOpen(true))}
        onOpenCustomPrint={() => guardToolAccess(() => setIsCustomPrintOpen(true))}
        onOpenCreatorStudio={() => guardToolAccess(() => setIsCreatorStudioOpen(true))}
        onOpenTemplates={() => guardToolAccess(() => setIsTemplatesOpen(true))}
        onOpenQrCode={() => guardToolAccess(() => setIsQrCodeOpen(true))}
      />

      {/* Business Banner Maker Wizard */}
      <BannerWizardModal
        isOpen={isBannerWizardOpen}
        onClose={() => setIsBannerWizardOpen(false)}
        onApplyBanner={handleApplyBanner}
      />

      {/* AI & Vector Logo Maker Wizard */}
      <LogoWizardModal
        isOpen={isLogoWizardOpen}
        onClose={() => setIsLogoWizardOpen(false)}
        onApplyLogo={handleApplyLogo}
      />

      {/* Business Advertisement Maker Wizard */}
      <AdWizardModal
        isOpen={isAdWizardOpen}
        onClose={() => setIsAdWizardOpen(false)}
        onApplyAd={handleApplyAd}
      />

      {/* ID Card, Badge & ATM Visiting Card Studio Wizard */}
      <IdCardWizardModal
        isOpen={isIdCardWizardOpen}
        onClose={() => setIsIdCardWizardOpen(false)}
        onApplyIdCard={handleApplyIdCard}
      />

      {/* Certificate, Award & Invitation Card Studio Wizard */}
      <CertificateInviteWizardModal
        isOpen={isCertificateWizardOpen}
        onClose={() => setIsCertificateWizardOpen(false)}
        onApplyDesign={handleApplyCertificate}
      />

      {/* My Saved Designs Library & JSON Backup */}
      <SavedProjectsModal
        isOpen={isSavedProjectsOpen}
        onClose={() => setIsSavedProjectsOpen(false)}
        currentProject={project}
        onLoadProject={handleLoadSavedProject}
        onRenameCurrentTitle={handleRenameCurrentTitle}
      />

      {/* AI Image Generator Modal */}
      <AiImageModal
        isOpen={isAiImageOpen}
        onClose={() => setIsAiImageOpen(false)}
        onApplyAsBackground={handleApplyAsBackground}
        onAddAsImageLayer={handleAddAsImageLayer}
        onApplyPresetTemplate={handleSelectTemplateById}
        currentWidth={project.width}
        currentHeight={project.height}
      />

      {/* Trilingual Copy Assistant Modal */}
      <AiCopyAssistantModal
        isOpen={isAiCopyOpen}
        onClose={() => setIsAiCopyOpen(false)}
        onApplyCopy={handleApplyAiCopy}
        onOpenAiImageWithPrompt={() => {
          setIsAiImageOpen(true);
        }}
      />

      {/* Curated Bharat Template Gallery Modal */}
      <TemplateGalleryModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        currentMode={currentMode}
      />

      {/* High-Resolution Export Modal */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        project={project}
        svgRef={svgRef}
        onOpenPdfStudio={() => guardToolAccess(() => setIsPdfStudioOpen(true))}
      />

      {/* Bharat QR Code Generator Modal */}
      <QrCodeModal
        isOpen={isQrCodeOpen}
        onClose={() => setIsQrCodeOpen(false)}
        onAddQrLayer={handleAddQrCodeLayer}
      />

      {/* Razorpay Pro Subscription Modal */}
      <PricingModal />

      {/* Verified User Account & PIN Security Panel */}
      <UserPanelModal />

      {/* Admin Command Center & Revenue Wallet */}
      <AdminPanelModal />

      {/* Real-time Admin Moderation Lockout Notice */}
      <ModerationLockOverlay />

      {/* Unique Studio Feedback & Direct Replies Modal */}
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        currentProject={project}
      />

      {/* Bharat PDF Studio (Create, Edit, Merge & Sign) */}
      <PdfStudioModal
        isOpen={isPdfStudioOpen}
        onClose={() => setIsPdfStudioOpen(false)}
        currentProject={project}
        svgRef={svgRef}
      />

      {/* Bharat Photo Studio Editor */}
      <PhotoStudioModal
        isOpen={isPhotoStudioOpen}
        onClose={() => setIsPhotoStudioOpen(false)}
        currentProject={project}
        svgRef={svgRef}
        onAddAsImageLayer={(dataUrl, label) => handleAddAsImageLayer(dataUrl, label)}
        onApplyAsBackground={handleApplyAsBackground}
      />

      {/* Bharat Audio Studio (Voice Recording, Noise Removal, Text-to-Audio & Audio Editing) */}
      <AudioStudioModal
        isOpen={isAudioStudioOpen}
        onClose={() => setIsAudioStudioOpen(false)}
        initialMode={audioStudioInitialMode}
        initialTtsText={ttsPrefillText}
      />

      {/* Bharat Business & Shop Office Suite */}
      <BusinessSuiteModal
        isOpen={isBusinessSuiteOpen}
        onClose={() => setIsBusinessSuiteOpen(false)}
        defaultShopName={project.title}
        onAddToCanvas={(dataUrl, label) => handleAddAsImageLayer(dataUrl, label)}
      />

      {/* MPR Connect: Single & Couple Dating + All-Type Live Chat */}
      <DatingConnectModal
        isOpen={isDatingConnectOpen}
        onClose={() => setIsDatingConnectOpen(false)}
      />

      {/* MPR Print Mart: Custom Design-Based T-Shirt, Mug & Phone Cover Studio */}
      <CustomPrintModal
        isOpen={isCustomPrintOpen}
        onClose={() => setIsCustomPrintOpen(false)}
        mainCanvasSvgRef={svgRef}
        mainProjectTitle={project.title}
      />

      {/* YouTube & Facebook Content Script, Story & Thumbnail Studio */}
      <CreatorStudioModal
        isOpen={isCreatorStudioOpen}
        onClose={() => setIsCreatorStudioOpen(false)}
        onApplyThumbnailProject={handleApplyThumbnailProject}
        onSendScriptToVoiceover={handleSendScriptToVoiceover}
        defaultChannelName={userProfile?.displayName || 'MPR Hub Creator'}
      />

      {/* Keyboard Shortcuts & Reset Modal */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
        onResetProject={handleResetProject}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
