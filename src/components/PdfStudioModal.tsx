import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  FileText,
  FilePlus2,
  Pencil,
  Layers,
  PenTool,
  Upload,
  Download,
  RotateCw,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Copy,
  CheckCircle2,
  AlertCircle,
  Type,
  Eraser,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { DesignProject } from '../types/design';
import {
  PdfPagePreset,
  EditablePageItem,
  TextAnnotationSpec,
  renderSvgToPngBytes,
  createPdfFromImages,
  createTextDocumentPdf,
  renderPdfThumbnails,
  renderPdfPagePreview,
  buildEditedPdf,
  mergeDocumentsToPdf,
  signPdfDocument,
  triggerPdfDownload,
} from '../utils/pdfStudio';

type PdfTab = 'create' | 'edit' | 'merge' | 'sign';

interface PdfStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: DesignProject;
  svgRef: React.RefObject<SVGSVGElement | null>;
}

interface QueuedImageItem {
  id: string;
  name: string;
  previewUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  bytes: Uint8Array;
}

interface MergeFileItem {
  id: string;
  name: string;
  kind: 'pdf' | 'png' | 'jpeg';
  pageCount: number;
  bytes: Uint8Array;
}

export const PdfStudioModal: React.FC<PdfStudioModalProps> = ({
  isOpen,
  onClose,
  currentProject,
  svgRef,
}) => {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<PdfTab>('create');
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // ---------------- TAB 1: CREATE PDF ----------------
  const [createSource, setCreateSource] = useState<'canvas' | 'images' | 'text'>('canvas');
  const [pagePreset, setPagePreset] = useState<PdfPagePreset>('match');
  const [createTitle, setCreateTitle] = useState(currentProject.title || 'Bharat-Design-Document');
  const [queuedImages, setQueuedImages] = useState<QueuedImageItem[]>([]);
  const [docHeading, setDocHeading] = useState('');
  const [docBody, setDocBody] = useState('');
  const [docFooter, setDocFooter] = useState('Created with Bharat Design PDF Studio');

  // ---------------- TAB 2: EDIT PDF ----------------
  const [editFileName, setEditFileName] = useState('');
  const [editSourceBytes, setEditSourceBytes] = useState<Uint8Array | null>(null);
  const [editPages, setEditPages] = useState<EditablePageItem[]>([]);
  const [selectedEditPageUid, setSelectedEditPageUid] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<TextAnnotationSpec[]>([]);
  const [noteText, setNoteText] = useState('APPROVED');
  const [noteColor, setNoteColor] = useState('#DC2626');
  const [noteSize, setNoteSize] = useState(18);
  const [noteTarget, setNoteTarget] = useState<'selected' | 'all'>('selected');
  const [notePlacement, setNotePlacement] = useState<'top' | 'center' | 'bottom'>('top');
  const [watermarkText, setWatermarkText] = useState('');
  const [addPageNumbers, setAddPageNumbers] = useState(false);

  // ---------------- TAB 3: MERGE PDF ----------------
  const [mergeItems, setMergeItems] = useState<MergeFileItem[]>([]);

  // ---------------- TAB 4: SIGN PDF ----------------
  const [signFileName, setSignFileName] = useState('');
  const [signSourceBytes, setSignSourceBytes] = useState<Uint8Array | null>(null);
  const [signPageNumber, setSignPageNumber] = useState(1);
  const [signTotalPages, setSignTotalPages] = useState(1);
  const [signPreviewUrl, setSignPreviewUrl] = useState<string | null>(null);
  const [sigMode, setSigMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [sigInkColor, setSigInkColor] = useState('#0F172A');
  const [typedSigName, setTypedSigName] = useState('Prodyut Adhikari');
  const [typedSigFont, setTypedSigFont] = useState<'cursive' | 'serif' | 'sans'>('cursive');
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const [sigPos, setSigPos] = useState<{ normX: number; normY: number }>({
    normX: 0.72,
    normY: 0.82,
  });
  const [sigWidthRatio, setSigWidthRatio] = useState(0.24);
  const [includeSignDate, setIncludeSignDate] = useState(true);
  const [signAllPages, setSignAllPages] = useState(false);

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setCreateTitle(currentProject.title || 'Bharat-Design-Document');
      setStatusMsg(null);
    }
  }, [isOpen, currentProject.title]);

  // Render page preview whenever Sign PDF bytes or page number changes
  useEffect(() => {
    let cancelled = false;
    if (!isOpen || !signSourceBytes) return;
    (async () => {
      try {
        const res = await renderPdfPagePreview(signSourceBytes, signPageNumber, 740);
        if (!cancelled) {
          setSignPreviewUrl(res.dataUrl);
          setSignTotalPages(res.totalPages);
        }
      } catch {
        if (!cancelled) {
          setStatusMsg({
            type: 'err',
            text: pickText(lang, {
              en: 'Could not preview this PDF page.',
              hi: 'PDF पेज प्रीव्यू लोड नहीं हो सका।',
              bn: 'PDF পেজ প্রিভিউ লোড করা যায়নি।',
            }),
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, signSourceBytes, signPageNumber, lang]);

  // Generate typed signature PNG automatically in 'type' mode
  useEffect(() => {
    if (sigMode !== 'type') return;
    const text = typedSigName.trim();
    if (!text) {
      setSigDataUrl(null);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 520;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const fontFamily =
      typedSigFont === 'cursive'
        ? '"Brush Script MT", "Segoe Script", cursive'
        : typedSigFont === 'serif'
        ? 'Georgia, "Times New Roman", serif'
        : 'system-ui, sans-serif';
    ctx.font = `${typedSigFont === 'cursive' ? 'italic 56px' : 'bold 42px'} ${fontFamily}`;
    ctx.fillStyle = sigInkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    setSigDataUrl(canvas.toDataURL('image/png'));
  }, [sigMode, typedSigName, typedSigFont, sigInkColor]);

  if (!isOpen) return null;

  const showOk = (text: string) => setStatusMsg({ type: 'ok', text });
  const showErr = (text: string) => setStatusMsg({ type: 'err', text });

  // ==================== CREATE TAB HANDLERS ====================
  const handleAddCreateImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const added: QueuedImageItem[] = [];
    for (const file of files) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
      const mimeType: 'image/png' | 'image/jpeg' = isPng ? 'image/png' : 'image/jpeg';
      const blob = new Blob([buf], { type: mimeType });
      added.push({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        previewUrl: URL.createObjectURL(blob),
        mimeType,
        bytes: buf,
      });
    }
    setQueuedImages((prev) => [...prev, ...added]);
    setStatusMsg(null);
  };

  const handleGenerateCreatedPdf = async () => {
    setStatusMsg(null);
    setBusyMsg(
      pickText(lang, {
        en: 'Building PDF document...',
        hi: 'PDF दस्तावेज़ तैयार हो रहा है...',
        bn: 'PDF তৈরি হচ্ছে...',
      })
    );
    try {
      let pdfBytes: Uint8Array;
      if (createSource === 'canvas') {
        if (!svgRef.current) throw new Error('Active design canvas unavailable.');
        const pngBytes = await renderSvgToPngBytes(
          svgRef.current,
          currentProject.width,
          currentProject.height,
          2
        );
        pdfBytes = await createPdfFromImages(
          [{ bytes: pngBytes, mimeType: 'image/png' }],
          pagePreset,
          createTitle || 'Bharat Design'
        );
      } else if (createSource === 'images') {
        if (queuedImages.length === 0) {
          throw new Error(
            pickText(lang, {
              en: 'Please upload at least 1 PNG or JPG image first.',
              hi: 'कृपया पहले कम से कम 1 PNG या JPG छवि चुनें।',
              bn: 'অনুগ্রহ করে অন্তত ১টি PNG বা JPG ছবি আপলোড করুন।',
            })
          );
        }
        pdfBytes = await createPdfFromImages(
          queuedImages.map((img) => ({ bytes: img.bytes, mimeType: img.mimeType })),
          pagePreset === 'match' ? 'a4_portrait' : pagePreset,
          createTitle || 'Bharat Image PDF'
        );
      } else {
        if (!docHeading.trim() && !docBody.trim()) {
          throw new Error(
            pickText(lang, {
              en: 'Enter a heading or paragraph text to create the PDF.',
              hi: 'PDF बनाने के लिए शीर्षक या टेक्स्ट लिखें।',
              bn: 'PDF তৈরি করতে শিরোনাম বা টেক্সট লিখুন।',
            })
          );
        }
        pdfBytes = await createTextDocumentPdf({
          title: docHeading,
          body: docBody,
          footerNote: docFooter,
          preset: pagePreset === 'match' ? 'a4_portrait' : pagePreset,
        });
      }

      triggerPdfDownload(pdfBytes, createTitle || 'bharat-design');
      showOk(
        pickText(lang, {
          en: 'PDF created and downloaded cleanly!',
          hi: 'PDF सफलतापूर्वक बनकर डाउनलोड हो गया!',
          bn: 'PDF সফলভাবে তৈরি এবং ডাউনলোড হয়েছে!',
        })
      );
    } catch (err: any) {
      showErr(err?.message || 'PDF creation failed.');
    } finally {
      setBusyMsg(null);
    }
  };

  // ==================== EDIT TAB HANDLERS ====================
  const handleUploadEditPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMsg(null);
    setBusyMsg(
      pickText(lang, {
        en: 'Rendering PDF pages...',
        hi: 'PDF पेज लोड हो रहे हैं...',
        bn: 'PDF পেজগুলো লোড হচ্ছে...',
      })
    );
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const thumbs = await renderPdfThumbnails(bytes, 200);
      const items: EditablePageItem[] = thumbs.map((t, idx) => ({
        uid: `pg-${Date.now()}-${idx}`,
        originalIndex: t.pageNumber - 1,
        rotationDelta: 0,
        thumbnailUrl: t.thumbnailUrl,
        width: t.width,
        height: t.height,
      }));
      setEditFileName(file.name.replace(/\.pdf$/i, ''));
      setEditSourceBytes(bytes);
      setEditPages(items);
      setSelectedEditPageUid(items[0]?.uid || null);
      setAnnotations([]);
      showOk(
        pickText(lang, {
          en: `Loaded ${items.length} page(s) ready to edit.`,
          hi: `${items.length} पेज संपादन के लिए तैयार हैं।`,
          bn: `${items.length}টি পেজ এডিট করার জন্য প্রস্তুত।`,
        })
      );
    } catch {
      showErr(
        pickText(lang, {
          en: 'Could not read this PDF. Make sure it is not password-locked.',
          hi: 'यह PDF पढ़ा नहीं जा सका (पासवर्ड-लॉक्ड PDF समर्थित नहीं है)।',
          bn: 'এই PDF পড়া যায়নি। পাসওয়ার্ড লক ছাড়া বৈধ PDF দিন।',
        })
      );
    } finally {
      setBusyMsg(null);
    }
  };

  const handleMoveEditPage = (index: number, dir: -1 | 1) => {
    setEditPages((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleRotateEditPage = (uid: string) => {
    setEditPages((prev) =>
      prev.map((p) =>
        p.uid === uid ? { ...p, rotationDelta: (p.rotationDelta + 90) % 360 } : p
      )
    );
  };

  const handleDuplicateEditPage = (index: number) => {
    setEditPages((prev) => {
      const copy = [...prev];
      const src = copy[index];
      copy.splice(index + 1, 0, {
        ...src,
        uid: `pg-copy-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      });
      return copy;
    });
  };

  const handleDeleteEditPage = (uid: string) => {
    setEditPages((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((p) => p.uid !== uid);
      if (selectedEditPageUid === uid) {
        setSelectedEditPageUid(next[0]?.uid || null);
      }
      return next;
    });
  };

  const handleAddAnnotation = () => {
    if (!noteText.trim()) return;
    const normY = notePlacement === 'top' ? 0.08 : notePlacement === 'center' ? 0.5 : 0.92;
    const newNote: TextAnnotationSpec = {
      id: `note-${Date.now()}`,
      pageUid: noteTarget === 'all' ? 'all' : selectedEditPageUid || 'all',
      text: noteText.trim().slice(0, 120),
      normX: 0.5,
      normY,
      fontSize: noteSize,
      colorHex: noteColor,
      opacity: 0.9,
    };
    setAnnotations((prev) => [...prev, newNote]);
    showOk(
      pickText(lang, {
        en: 'Text annotation added to PDF export.',
        hi: 'टेक्स्ट एनोटेशन जुड़ गया।',
        bn: 'টেক্সট নোট যুক্ত হয়েছে।',
      })
    );
  };

  const handleDownloadEditedPdf = async () => {
    if (!editSourceBytes || editPages.length === 0) return;
    setBusyMsg(
      pickText(lang, {
        en: 'Saving edited PDF...',
        hi: 'संपादित PDF सेव हो रहा है...',
        bn: 'এডিট করা PDF সেভ হচ্ছে...',
      })
    );
    try {
      const outBytes = await buildEditedPdf({
        sourcePdfBytes: editSourceBytes,
        pages: editPages,
        annotations,
        addPageNumbers,
        watermarkText,
      });
      triggerPdfDownload(outBytes, `${editFileName || 'edited'}-edited`);
      showOk(
        pickText(lang, {
          en: 'Edited PDF downloaded!',
          hi: 'संपादित PDF डाउनलोड हो गया!',
          bn: 'এডিট করা PDF ডাউনলোড হয়েছে!',
        })
      );
    } catch (err: any) {
      showErr(err?.message || 'Failed to save edited PDF.');
    } finally {
      setBusyMsg(null);
    }
  };

  // ==================== MERGE TAB HANDLERS ====================
  const handleAddMergeFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    setBusyMsg(
      pickText(lang, {
        en: 'Reading files for merge...',
        hi: 'फ़ाइलें पढ़ी जा रही हैं...',
        bn: 'ফাইলগুলো পড়া হচ্ছে...',
      })
    );
    try {
      const { PDFDocument } = await import('pdf-lib');
      const additions: MergeFileItem[] = [];
      for (const file of files) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const lower = file.name.toLowerCase();
        if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
          const parsed = await PDFDocument.load(bytes);
          additions.push({
            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: 'pdf',
            pageCount: parsed.getPageCount(),
            bytes,
          });
        } else {
          const isPng = file.type === 'image/png' || lower.endsWith('.png');
          additions.push({
            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: isPng ? 'png' : 'jpeg',
            pageCount: 1,
            bytes,
          });
        }
      }
      setMergeItems((prev) => [...prev, ...additions]);
      showOk(
        pickText(lang, {
          en: `Added ${additions.length} file(s) to merge queue.`,
          hi: `${additions.length} फ़ाइलें मर्ज सूची में जोड़ी गईं।`,
          bn: `${additions.length}টি ফাইল মার্জ তালিকায় যুক্ত হয়েছে।`,
        })
      );
    } catch {
      showErr(
        pickText(lang, {
          en: 'One of the files could not be parsed (password-protected PDFs cannot be merged).',
          hi: 'किसी फ़ाइल को पढ़ा नहीं जा सका।',
          bn: 'একটি ফাইল পড়া যায়নি (পাসওয়ার্ড দেওয়া PDF মার্জ করা যায় না)।',
        })
      );
    } finally {
      setBusyMsg(null);
    }
  };

  const handleMoveMergeItem = (index: number, dir: -1 | 1) => {
    setMergeItems((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleExecuteMerge = async () => {
    if (mergeItems.length < 2) {
      showErr(
        pickText(lang, {
          en: 'Add at least 2 PDF or Image files to merge.',
          hi: 'मर्ज करने के लिए कम से कम 2 फ़ाइलें चुनें।',
          bn: 'মার্জ করতে অন্তত ২টি PDF বা ছবি যোগ করুন।',
        })
      );
      return;
    }
    setBusyMsg(
      pickText(lang, {
        en: 'Merging documents into one PDF...',
        hi: 'दस्तावेज़ मर्ज हो रहे हैं...',
        bn: 'ডকুমেন্টগুলো একটি PDF-এ মার্জ হচ্ছে...',
      })
    );
    try {
      const outBytes = await mergeDocumentsToPdf(
        mergeItems.map((m) => ({ name: m.name, kind: m.kind, bytes: m.bytes }))
      );
      triggerPdfDownload(outBytes, 'bharat-merged-document');
      showOk(
        pickText(lang, {
          en: 'Merged PDF downloaded successfully!',
          hi: 'मर्ज किया गया PDF डाउनलोड हो गया!',
          bn: 'মার্জ করা PDF ডাউনলোড সম্পন্ন!',
        })
      );
    } catch (err: any) {
      showErr(err?.message || 'Merge failed.');
    } finally {
      setBusyMsg(null);
    }
  };

  // ==================== SIGN TAB HANDLERS ====================
  const handleUploadSignPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatusMsg(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setSignFileName(file.name.replace(/\.pdf$/i, ''));
      setSignPageNumber(1);
      setSignSourceBytes(bytes);
    } catch {
      showErr('Could not load PDF for signing.');
    }
  };

  const getCanvasPoint = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number
  ) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(canvas, e.clientX, e.clientY);
    ctx.strokeStyle = sigInkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    isDrawingRef.current = true;
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(canvas, e.clientX, e.clientY);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleSigPointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = sigCanvasRef.current;
    if (canvas) {
      setSigDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const handleClearDrawSig = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSigDataUrl(null);
  };

  const handleUploadSigImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const imgUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(600, img.width);
      canvas.height = Math.round((canvas.width / Math.max(1, img.width)) * img.height);
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      setSigDataUrl(canvas.toDataURL('image/png'));
      URL.revokeObjectURL(imgUrl);
    };
    img.src = imgUrl;
  };

  const handlePreviewClickToPlaceSig = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const normY = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / Math.max(1, rect.height)));
    setSigPos({ normX, normY });
  };

  const handleApplySignatureAndDownload = async () => {
    if (!signSourceBytes || !sigDataUrl) {
      showErr(
        pickText(lang, {
          en: 'Please upload a PDF and create or upload your signature first.',
          hi: 'कृपया पहले PDF और हस्ताक्षर तैयार करें।',
          bn: 'অনুগ্রহ করে প্রথমে একটি PDF এবং আপনার স্বাক্ষর যুক্ত করুন।',
        })
      );
      return;
    }

    setBusyMsg(
      pickText(lang, {
        en: 'Signing PDF document...',
        hi: 'PDF पर हस्ताक्षर जोड़े जा रहे हैं...',
        bn: 'PDF-এ স্বাক্ষর যুক্ত হচ্ছে...',
      })
    );
    try {
      const res = await fetch(sigDataUrl);
      const pngBytes = new Uint8Array(await res.arrayBuffer());
      const dateStr = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const signedBytes = await signPdfDocument(signSourceBytes, {
        pngBytes,
        pageNumber: signPageNumber,
        applyToAllPages: signAllPages,
        normX: sigPos.normX,
        normY: sigPos.normY,
        widthRatio: sigWidthRatio,
        captionText: includeSignDate ? `Signed ${dateStr}` : undefined,
      });

      triggerPdfDownload(signedBytes, `${signFileName || 'document'}-signed`);
      showOk(
        pickText(lang, {
          en: 'Signed PDF downloaded successfully!',
          hi: 'हस्ताक्षरित PDF डाउनलोड हो गया!',
          bn: 'স্বাক্ষরিত PDF সফলভাবে ডাউনলোড হয়েছে!',
        })
      );
    } catch (err: any) {
      showErr(err?.message || 'Failed to sign PDF.');
    } finally {
      setBusyMsg(null);
    }
  };

  const totalMergePages = mergeItems.reduce((acc, item) => acc + item.pageCount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-start sm:items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/75 gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white leading-snug">
                {pickText(lang, {
                  en: 'Bharat PDF Studio — Create, Edit, Merge & Sign',
                  hi: 'भारत PDF स्टूडियो — बनाएँ, संपादित करें, मर्ज व हस्ताक्षर करें',
                  bn: 'ভারত PDF স্টুডিও — তৈরি, এডিট, মার্জ ও স্বাক্ষর',
                })}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {pickText(lang, {
                  en: '100% browser-based PDF suite. Your documents never leave your device.',
                  hi: '100% सुरक्षित ब्राउज़र आधारित PDF टूल। आपकी फ़ाइलें डिवाइस से बाहर नहीं जातीं।',
                  bn: '১০০% ব্রাউজার-ভিত্তিক নিরাপদ PDF টুল — আপনার ফাইল আপনার ডিভাইসেই থাকে।',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF Studio"
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Core Tool Tabs */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-800 bg-slate-950/40">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-full sm:w-auto">
            {(
              [
                {
                  id: 'create',
                  icon: <FilePlus2 className="w-3.5 h-3.5 shrink-0" />,
                  label: { en: 'Create PDF', hi: 'PDF बनाएँ', bn: 'PDF তৈরি' },
                },
                {
                  id: 'edit',
                  icon: <Pencil className="w-3.5 h-3.5 shrink-0" />,
                  label: { en: 'Edit Pages', hi: 'पेज संपादन', bn: 'এডিট PDF' },
                },
                {
                  id: 'merge',
                  icon: <Layers className="w-3.5 h-3.5 shrink-0" />,
                  label: { en: 'Merge PDFs', hi: 'PDF मर्ज', bn: 'মার্জ PDF' },
                },
                {
                  id: 'sign',
                  icon: <PenTool className="w-3.5 h-3.5 shrink-0" />,
                  label: { en: 'Sign PDF', hi: 'हस्ताक्षर (Sign)', bn: 'স্বাক্ষর (Sign)' },
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setStatusMsg(null);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label[lang]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Status / Error Banner */}
        {(statusMsg || busyMsg) && (
          <div className="px-4 sm:px-6 pt-3">
            {busyMsg ? (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 font-medium">
                {busyMsg}
              </div>
            ) : statusMsg ? (
              <div
                className={`px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2 border ${
                  statusMsg.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {statusMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            ) : null}
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          {/* ==================== TAB 1: CREATE PDF ==================== */}
          {activeTab === 'create' && (
            <div className="space-y-5">
              {/* Source Mode Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      id: 'canvas',
                      title: {
                        en: 'From Active Canvas',
                        hi: 'वर्तमान डिज़ाइन कैनवास से',
                        bn: 'বর্তমান ডিজাইন ক্যানভাস থেকে',
                      },
                      desc: `${currentProject.width}×${currentProject.height} px · ${currentProject.mode}`,
                    },
                    {
                      id: 'images',
                      title: {
                        en: 'Images to PDF',
                        hi: 'फ़ोटो / इमेज से PDF',
                        bn: 'ছবি থেকে PDF',
                      },
                      desc: pickText(lang, {
                        en: 'Combine multiple PNG/JPG photos',
                        hi: 'कई PNG/JPG फ़ोटो जोड़ें',
                        bn: 'একাধিক PNG/JPG ছবি একসাথে',
                      }),
                    },
                    {
                      id: 'text',
                      title: {
                        en: 'Quick Document PDF',
                        hi: 'टेक्स्ट / नोटिस दस्तावेज़',
                        bn: 'নতুন টেক্সট ডকুমেন্ট',
                      },
                      desc: pickText(lang, {
                        en: 'Create A4 notice or letter PDF',
                        hi: 'A4 नोटिस या पत्र बनाएं',
                        bn: 'A4 নোটিশ বা চিঠি তৈরি করুন',
                      }),
                    },
                  ] as const
                ).map((item) => {
                  const active = createSource === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCreateSource(item.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="font-bold text-xs">{item.title[lang]}</div>
                      <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                        {item.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Filename + Page Preset */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'PDF File Name',
                      hi: 'PDF फ़ाइल का नाम',
                      bn: 'PDF ফাইলের নাম',
                    })}
                  </label>
                  <input
                    type="text"
                    value={createTitle}
                    onChange={(e) => setCreateTitle(e.target.value)}
                    placeholder="bharat-document"
                    className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'Page Size',
                      hi: 'पेज साइज़',
                      bn: 'পেজ সাইজ',
                    })}
                  </label>
                  <select
                    value={createSource !== 'canvas' && pagePreset === 'match' ? 'a4_portrait' : pagePreset}
                    onChange={(e) => setPagePreset(e.target.value as PdfPagePreset)}
                    className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                  >
                    {createSource === 'canvas' && (
                      <option value="match">
                        Match Canvas Exact Aspect ({currentProject.width}×{currentProject.height})
                      </option>
                    )}
                    <option value="a4_portrait">A4 Portrait (595 × 842 pt)</option>
                    <option value="a4_landscape">A4 Landscape (842 × 595 pt)</option>
                    <option value="letter">US Letter (612 × 792 pt)</option>
                  </select>
                </div>
              </div>

              {createSource === 'images' && (
                <div className="space-y-3 p-4 bg-slate-950 border border-slate-800 rounded-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-amber-400" />
                      <span>
                        {pickText(lang, {
                          en: `Selected Images (${queuedImages.length})`,
                          hi: `चयनित छवियाँ (${queuedImages.length})`,
                          bn: `নির্বাচিত ছবি (${queuedImages.length})`,
                        })}
                      </span>
                    </span>
                    <label className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {pickText(lang, {
                          en: 'Upload PNG / JPG',
                          hi: 'PNG / JPG अपलोड करें',
                          bn: 'PNG / JPG যোগ করুন',
                        })}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        multiple
                        onChange={handleAddCreateImages}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {queuedImages.length === 0 ? (
                    <div className="py-6 text-center text-slate-400 border border-dashed border-slate-800 rounded-xl">
                      {pickText(lang, {
                        en: 'Upload one or more photos or scans to convert them into a clean PDF.',
                        hi: 'PDF में बदलने के लिए एक या अधिक फ़ोटो अपलोड करें।',
                        bn: 'PDF তৈরি করতে এক বা একাধিক ছবি আপলোড করুন।',
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {queuedImages.map((img, idx) => (
                        <div
                          key={img.id}
                          className="p-2 bg-slate-900 border border-slate-800 rounded-xl space-y-2"
                        >
                          <img
                            src={img.previewUrl}
                            alt={img.name}
                            className="w-full h-24 object-cover rounded-lg bg-black"
                          />
                          <div className="text-[11px] text-slate-300 truncate">{img.name}</div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                              #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setQueuedImages((prev) => {
                                    if (idx === 0) return prev;
                                    const copy = [...prev];
                                    const [m] = copy.splice(idx, 1);
                                    copy.splice(idx - 1, 0, m);
                                    return copy;
                                  })
                                }
                                className="p-1 bg-slate-800 hover:bg-slate-700 rounded text-slate-300 cursor-pointer"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setQueuedImages((prev) => prev.filter((x) => x.id !== img.id))
                                }
                                className="p-1 bg-slate-800 hover:bg-rose-500/20 rounded text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {createSource === 'text' && (
                <div className="space-y-3 p-4 bg-slate-950 border border-slate-800 rounded-2xl">
                  <input
                    type="text"
                    value={docHeading}
                    onChange={(e) => setDocHeading(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'Document Heading (e.g. Official Quotation / Notice)',
                      hi: 'दस्तावेज़ शीर्षक लिखें...',
                      bn: 'ডকুমেন্টের শিরোনাম লিখুন...',
                    })}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white font-semibold"
                  />
                  <textarea
                    rows={6}
                    value={docBody}
                    onChange={(e) => setDocBody(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'Write your document paragraphs here (automatically wraps across pages)...',
                      hi: 'अपना दस्तावेज़ पाठ यहाँ लिखें...',
                      bn: 'আপনার ডকুমেন্টের মূল লেখা এখানে লিখুন...',
                    })}
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-slate-100 resize-none leading-relaxed"
                  />
                  <input
                    type="text"
                    value={docFooter}
                    onChange={(e) => setDocFooter(e.target.value)}
                    placeholder="Footer text"
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-[11px] text-slate-300"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={Boolean(busyMsg)}
                  onClick={handleGenerateCreatedPdf}
                  className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'Create & Download PDF',
                      hi: 'PDF बनाएँ और डाउनलोड करें',
                      bn: 'PDF তৈরি ও ডাউনলোড করুন',
                    })}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: EDIT PDF ==================== */}
          {activeTab === 'edit' && (
            <div className="space-y-4">
              {!editSourceBytes ? (
                <div className="py-12 px-4 text-center border border-dashed border-slate-700 rounded-2xl bg-slate-950/60 space-y-3">
                  <Pencil className="w-10 h-10 text-amber-400 mx-auto" />
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white">
                      {pickText(lang, {
                        en: 'Upload a PDF to Reorder, Rotate, Annotate & Watermark',
                        hi: 'पेज बदलने, घुमाने, एनोटेट व वॉटरमार्क करने के लिए PDF अपलोड करें',
                        bn: 'পেজ সাজাতে, ঘোরাতে, লেখা বা ওয়াটারমার্ক যোগ করতে PDF আপলোড করুন',
                      })}
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      {pickText(lang, {
                        en: 'Delete unwanted pages, rotate scans 90°, stamp labels, add page numbers, and download instantly.',
                        hi: 'अतिरिक्त पेज हटाएँ, 90° घुमाएँ, स्टैम्प व पेज नंबर जोड़ें।',
                        bn: 'অপ্রয়োজনীয় পেজ মুছুন, ৯০° ঘোরান, স্ট্যাম্প ও পেজ নম্বর যোগ করে ডাউনলোড করুন।',
                      })}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>
                      {pickText(lang, {
                        en: 'Choose PDF File',
                        hi: 'PDF फ़ाइल चुनें',
                        bn: 'PDF ফাইল নির্বাচন করুন',
                      })}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handleUploadEditPdf}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <>
                  {/* Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 bg-slate-950 border border-slate-800 rounded-2xl">
                    <div className="text-xs text-slate-300 tabular-nums">
                      <strong className="text-white">{editFileName}.pdf</strong> ·{' '}
                      {editPages.length} page(s) · {annotations.length} annotation(s)
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-semibold cursor-pointer">
                        <span>Replace PDF</span>
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={handleUploadEditPdf}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={Boolean(busyMsg)}
                        onClick={handleDownloadEditedPdf}
                        className="px-4 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Edited PDF</span>
                      </button>
                    </div>
                  </div>

                  {/* Page Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {editPages.map((pg, idx) => {
                      const selected = selectedEditPageUid === pg.uid;
                      return (
                        <div
                          key={pg.uid}
                          onClick={() => setSelectedEditPageUid(pg.uid)}
                          className={`p-2.5 rounded-2xl border bg-slate-950 space-y-2 cursor-pointer transition-colors ${
                            selected
                              ? 'border-amber-400'
                              : 'border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="h-36 bg-slate-900 rounded-xl flex items-center justify-center overflow-hidden p-1.5">
                            <img
                              src={pg.thumbnailUrl}
                              alt={`Page ${idx + 1}`}
                              style={{ transform: `rotate(${pg.rotationDelta}deg)` }}
                              className="max-h-full max-w-full object-contain transition-transform duration-150"
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
                            <span>Page {idx + 1}</span>
                            {pg.rotationDelta > 0 && (
                              <span className="text-amber-400">{pg.rotationDelta}°</span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-800">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveEditPage(idx, -1);
                              }}
                              disabled={idx === 0}
                              title="Move left"
                              className="p-1 bg-slate-900 hover:bg-slate-800 disabled:opacity-30 rounded text-slate-300 cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveEditPage(idx, 1);
                              }}
                              disabled={idx === editPages.length - 1}
                              title="Move right"
                              className="p-1 bg-slate-900 hover:bg-slate-800 disabled:opacity-30 rounded text-slate-300 cursor-pointer"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRotateEditPage(pg.uid);
                              }}
                              title="Rotate 90°"
                              className="p-1 bg-slate-900 hover:bg-slate-800 rounded text-amber-400 cursor-pointer"
                            >
                              <RotateCw className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDuplicateEditPage(idx);
                              }}
                              title="Duplicate page"
                              className="p-1 bg-slate-900 hover:bg-slate-800 rounded text-sky-400 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={editPages.length <= 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteEditPage(pg.uid);
                              }}
                              title="Delete page"
                              className="p-1 bg-slate-900 hover:bg-rose-500/20 disabled:opacity-30 rounded text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Annotation, Watermark & Page Numbers Controls */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <Type className="w-4 h-4 text-amber-400" />
                        <span>
                          {pickText(lang, {
                            en: 'Add Text / Stamp Annotation',
                            hi: 'टेक्स्ट या स्टैम्प जोड़ें',
                            bn: 'টেক্সট বা স্ট্যাম্প নোট যোগ করুন',
                          })}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          placeholder="e.g. APPROVED / PAID / Note..."
                          className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                        />
                        <input
                          type="color"
                          value={noteColor}
                          onChange={(e) => setNoteColor(e.target.value)}
                          className="w-9 h-8 bg-slate-900 border border-slate-800 rounded-lg p-0.5 cursor-pointer"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={noteTarget}
                          onChange={(e) => setNoteTarget(e.target.value as 'selected' | 'all')}
                          className="px-2 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-white"
                        >
                          <option value="selected">Selected Page</option>
                          <option value="all">All Pages</option>
                        </select>
                        <select
                          value={notePlacement}
                          onChange={(e) =>
                            setNotePlacement(e.target.value as 'top' | 'center' | 'bottom')
                          }
                          className="px-2 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-white"
                        >
                          <option value="top">Top</option>
                          <option value="center">Center</option>
                          <option value="bottom">Bottom</option>
                        </select>
                        <input
                          type="number"
                          min={9}
                          max={48}
                          value={noteSize}
                          onChange={(e) => setNoteSize(Number(e.target.value) || 16)}
                          className="px-2 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-white font-mono tabular-nums"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={handleAddAnnotation}
                          className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold rounded-lg text-xs cursor-pointer"
                        >
                          + Apply Text Stamp
                        </button>
                        {annotations.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setAnnotations([])}
                            className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                          >
                            Clear ({annotations.length})
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                      <div className="font-bold text-white">
                        {pickText(lang, {
                          en: 'Watermark & Page Numbering',
                          hi: 'वॉटरमार्क व पेज नंबर',
                          bn: 'ওয়াটারমার্ক ও পেজ নম্বর',
                        })}
                      </div>
                      <input
                        type="text"
                        value={watermarkText}
                        onChange={(e) => setWatermarkText(e.target.value)}
                        placeholder={pickText(lang, {
                          en: 'Optional diagonal watermark (e.g. CONFIDENTIAL)',
                          hi: 'वैकल्पिक वॉटरमार्क (जैसे CONFIDENTIAL)',
                          bn: 'ঐচ্ছিক ওয়াটারমার্ক (যেমন CONFIDENTIAL)',
                        })}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                      />
                      <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={addPageNumbers}
                          onChange={(e) => setAddPageNumbers(e.target.checked)}
                          className="accent-amber-400 w-4 h-4"
                        />
                        <span>
                          {pickText(lang, {
                            en: 'Add "Page X of Y" footer on every page',
                            hi: 'हर पेज पर "Page X of Y" नंबर जोड़ें',
                            bn: 'প্রতিটি পেজের নিচে "Page X of Y" নম্বর যোগ করুন',
                          })}
                        </span>
                      </label>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ==================== TAB 3: MERGE PDFs ==================== */}
          {activeTab === 'merge' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-950 border border-slate-800 rounded-2xl">
                <div className="space-y-0.5">
                  <div className="font-bold text-white">
                    {pickText(lang, {
                      en: `Merge Queue (${mergeItems.length} files · ${totalMergePages} total pages)`,
                      hi: `मर्ज सूची (${mergeItems.length} फ़ाइलें · कुल ${totalMergePages} पेज)`,
                      bn: `মার্জ তালিকা (${mergeItems.length}টি ফাইল · মোট ${totalMergePages} পেজ)`,
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {pickText(lang, {
                      en: 'Combine multiple PDFs and PNG/JPG scans in exact top-to-bottom order.',
                      hi: 'कई PDF और PNG/JPG फ़ाइलों को क्रम से जोड़कर एक PDF बनाएँ।',
                      bn: 'একাধিক PDF ও ছবি উপর থেকে নিচের ক্রমানুসারে একসাথে মার্জ করুন।',
                    })}
                  </p>
                </div>

                <label className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {pickText(lang, {
                      en: 'Add PDFs / Images',
                      hi: 'PDF / फ़ोटो जोड़ें',
                      bn: 'PDF / ছবি যোগ করুন',
                    })}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf,image/png,image/jpeg"
                    multiple
                    onChange={handleAddMergeFiles}
                    className="hidden"
                  />
                </label>
              </div>

              {mergeItems.length === 0 ? (
                <div className="py-12 px-4 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/50 space-y-2">
                  <Layers className="w-9 h-9 text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {pickText(lang, {
                      en: 'Click "Add PDFs / Images" above to queue 2 or more documents for merging.',
                      hi: 'मर्ज करने के लिए ऊपर "PDF / फ़ोटो जोड़ें" पर क्लिक करें।',
                      bn: 'মার্জ করার জন্য উপরের বাটনে ক্লিক করে ২ বা ততোধিক PDF/ছবি যোগ করুন।',
                    })}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {mergeItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3 bg-slate-950 border border-slate-800 rounded-xl"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono tabular-nums text-amber-400 flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{item.name}</div>
                          <div className="text-[11px] text-slate-400 uppercase font-mono tabular-nums">
                            {item.kind} · {item.pageCount} page(s)
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveMergeItem(idx, -1)}
                          className="p-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-30 rounded-lg text-slate-300 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === mergeItems.length - 1}
                          onClick={() => handleMoveMergeItem(idx, 1)}
                          className="p-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-30 rounded-lg text-slate-300 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMergeItems((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="p-1.5 bg-slate-900 hover:bg-rose-500/20 rounded-lg text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={mergeItems.length < 2 || Boolean(busyMsg)}
                  onClick={handleExecuteMerge}
                  className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'Merge & Download PDF',
                      hi: 'मर्ज करें व डाउनलोड करें',
                      bn: 'মার্জ ও ডাউনলোড করুন',
                    })}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: SIGN PDF ==================== */}
          {activeTab === 'sign' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Signature Pad & Controls */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {signFileName ? `${signFileName}.pdf` : 'No PDF selected'}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {signSourceBytes
                        ? `Page ${signPageNumber} of ${signTotalPages}`
                        : 'Upload a PDF to begin signing'}
                    </div>
                  </div>
                  <label className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-[11px] cursor-pointer shrink-0 whitespace-nowrap">
                    <span>{signSourceBytes ? 'Change PDF' : 'Upload PDF'}</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handleUploadSignPdf}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Signature Creation Mode */}
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {pickText(lang, {
                        en: 'Your e-Signature',
                        hi: 'आपका डिजिटल हस्ताक्षर',
                        bn: 'আপনার স্বাক্ষর তৈরি করুন',
                      })}
                    </span>
                    <div className="flex items-center gap-1">
                      {['#0F172A', '#1D4ED8', '#B91C1C'].map((ink) => (
                        <button
                          key={ink}
                          type="button"
                          onClick={() => setSigInkColor(ink)}
                          aria-label={`Ink color ${ink}`}
                          style={{ backgroundColor: ink }}
                          className={`w-4 h-4 rounded-full border cursor-pointer ${
                            sigInkColor === ink
                              ? 'border-amber-400 scale-110'
                              : 'border-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-xl">
                    {(
                      [
                        { id: 'draw', label: 'Draw' },
                        { id: 'type', label: 'Type' },
                        { id: 'upload', label: 'Upload' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSigMode(m.id)}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          sigMode === m.id
                            ? 'bg-amber-400 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {sigMode === 'draw' && (
                    <div className="space-y-2">
                      <canvas
                        ref={sigCanvasRef}
                        width={460}
                        height={160}
                        onPointerDown={handleSigPointerDown}
                        onPointerMove={handleSigPointerMove}
                        onPointerUp={handleSigPointerUp}
                        onPointerLeave={handleSigPointerUp}
                        className="w-full h-32 bg-white rounded-xl border border-slate-700 touch-none cursor-crosshair"
                      />
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Draw with mouse or finger</span>
                        <button
                          type="button"
                          onClick={handleClearDrawSig}
                          className="text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                        >
                          <Eraser className="w-3 h-3" />
                          <span>Clear</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {sigMode === 'type' && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={typedSigName}
                        onChange={(e) => setTypedSigName(e.target.value)}
                        placeholder="Type your signature name..."
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['cursive', 'serif', 'sans'] as const).map((styleKey) => (
                          <button
                            key={styleKey}
                            type="button"
                            onClick={() => setTypedSigFont(styleKey)}
                            className={`py-1.5 rounded-lg border text-[11px] capitalize cursor-pointer ${
                              typedSigFont === styleKey
                                ? 'border-amber-400 text-amber-300 bg-amber-500/10'
                                : 'border-slate-800 text-slate-400'
                            }`}
                          >
                            {styleKey}
                          </button>
                        ))}
                      </div>
                      {sigDataUrl && (
                        <div className="p-2 bg-white rounded-xl flex items-center justify-center">
                          <img src={sigDataUrl} alt="Typed signature" className="h-14 object-contain" />
                        </div>
                      )}
                    </div>
                  )}

                  {sigMode === 'upload' && (
                    <div className="space-y-2">
                      <label className="block p-4 border border-dashed border-slate-700 rounded-xl text-center text-slate-300 hover:border-amber-400 cursor-pointer">
                        <span>Upload PNG / JPG Signature or Stamp</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg"
                          onChange={handleUploadSigImage}
                          className="hidden"
                        />
                      </label>
                      {sigDataUrl && (
                        <div className="p-2 bg-white rounded-xl flex items-center justify-center">
                          <img src={sigDataUrl} alt="Uploaded signature" className="h-14 object-contain" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Signature Size & Options */}
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <div className="flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
                      <span>Signature Width</span>
                      <span className="font-mono">{Math.round(sigWidthRatio * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={45}
                      value={Math.round(sigWidthRatio * 100)}
                      onChange={(e) => setSigWidthRatio(Number(e.target.value) / 100)}
                      className="w-full accent-amber-400"
                    />
                    <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeSignDate}
                        onChange={(e) => setIncludeSignDate(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>Stamp signing date below signature</span>
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={signAllPages}
                        onChange={(e) => setSignAllPages(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>Apply signature to all pages</span>
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!signSourceBytes || !sigDataUrl || Boolean(busyMsg)}
                  onClick={handleApplySignatureAndDownload}
                  className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'Sign & Download PDF',
                      hi: 'हस्ताक्षर करें और PDF डाउनलोड करें',
                      bn: 'স্বাক্ষর করে PDF ডাউনলোড করুন',
                    })}
                  </span>
                </button>
              </div>

              {/* Right Column: Live Interactive Page Placement Preview */}
              <div className="lg:col-span-7 p-4 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    {pickText(lang, {
                      en: 'Click anywhere on page to position signature',
                      hi: 'हस्ताक्षर रखने के लिए पेज पर क्लिक करें',
                      bn: 'স্বাক্ষর বসাতে পেজের যেকোনো জায়গায় ক্লিক করুন',
                    })}
                  </span>
                  {signSourceBytes && (
                    <div className="flex items-center gap-1.5 text-xs tabular-nums">
                      <button
                        type="button"
                        disabled={signPageNumber <= 1}
                        onClick={() => setSignPageNumber((p) => Math.max(1, p - 1))}
                        className="p-1 bg-slate-900 border border-slate-800 rounded text-slate-300 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="font-mono text-slate-300">
                        {signPageNumber} / {signTotalPages}
                      </span>
                      <button
                        type="button"
                        disabled={signPageNumber >= signTotalPages}
                        onClick={() => setSignPageNumber((p) => Math.min(signTotalPages, p + 1))}
                        className="p-1 bg-slate-900 border border-slate-800 rounded text-slate-300 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {signPreviewUrl ? (
                  <div className="flex-1 flex items-center justify-center overflow-auto bg-slate-900 rounded-xl p-3">
                    <div
                      onClick={handlePreviewClickToPlaceSig}
                      className="relative inline-block cursor-crosshair select-none shadow-lg"
                    >
                      <img
                        src={signPreviewUrl}
                        alt={`PDF Page ${signPageNumber}`}
                        className="max-h-[460px] w-auto block rounded"
                      />
                      {sigDataUrl && (
                        <div
                          style={{
                            left: `${sigPos.normX * 100}%`,
                            top: `${sigPos.normY * 100}%`,
                            width: `${sigWidthRatio * 100}%`,
                            transform: 'translate(-50%, -50%)',
                          }}
                          className="absolute pointer-events-none border border-dashed border-amber-500 bg-amber-400/10 rounded p-0.5"
                        >
                          <img src={sigDataUrl} alt="Signature placement" className="w-full h-auto" />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 min-h-[320px] flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl text-slate-500 text-xs gap-2">
                    <PenTool className="w-8 h-8 text-slate-600" />
                    <span>Upload a PDF on the left to preview pages and place your signature</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
