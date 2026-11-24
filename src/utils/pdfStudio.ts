import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RenderedPdfPage {
  pageNumber: number; // 1-based original page number
  thumbnailUrl: string;
  width: number;
  height: number;
}

export interface EditablePageItem {
  uid: string;
  originalIndex: number; // 0-based index in source PDF
  rotationDelta: number; // 0, 90, 180, 270
  thumbnailUrl: string;
  width: number;
  height: number;
}

export interface TextAnnotationSpec {
  id: string;
  pageUid: string | 'all';
  text: string;
  normX: number; // 0..1 left to right
  normY: number; // 0..1 top to bottom
  fontSize: number;
  colorHex: string;
  opacity: number;
  rotateDeg?: number;
}

export interface SignaturePlacementSpec {
  pngBytes: Uint8Array;
  pageNumber: number; // 1-based
  applyToAllPages: boolean;
  normX: number; // 0..1 left to right
  normY: number; // 0..1 top to bottom
  widthRatio: number; // 0.12 .. 0.45 of page width
  captionText?: string;
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return rgb(r, g, b);
}

/**
 * Renders an SVG element (like Bharat Design's active CanvasWorkspace SVG) to PNG bytes.
 */
export async function renderSvgToPngBytes(
  svgElement: SVGSVGElement,
  width: number,
  height: number,
  scale = 2
): Promise<Uint8Array> {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[stroke-dasharray="4 3"]').forEach((el) => {
    el.parentElement?.remove();
  });
  clone.querySelectorAll('foreignObject').forEach((el) => el.remove());
  clone.setAttribute('width', `${width}`);
  clone.setAttribute('height', `${height}`);

  const svgStr = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to rasterize SVG canvas'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) throw new Error('Failed to encode canvas PNG');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type PdfPagePreset = 'match' | 'a4_portrait' | 'a4_landscape' | 'letter';

const PAGE_DIMENSIONS: Record<Exclude<PdfPagePreset, 'match'>, [number, number]> = {
  a4_portrait: [595.28, 841.89],
  a4_landscape: [841.89, 595.28],
  letter: [612, 792],
};

/**
 * Creates a PDF from an image (e.g., active canvas PNG or uploaded images).
 */
export async function createPdfFromImages(
  images: Array<{ bytes: Uint8Array; mimeType: 'image/png' | 'image/jpeg' }>,
  preset: PdfPagePreset,
  title = 'Bharat Design PDF'
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(title);
  pdfDoc.setCreator('Bharat Design PDF Studio');

  for (const item of images) {
    const embedded =
      item.mimeType === 'image/png'
        ? await pdfDoc.embedPng(item.bytes)
        : await pdfDoc.embedJpg(item.bytes);

    let pageW = embedded.width;
    let pageH = embedded.height;

    if (preset === 'match') {
      // Scale to comfortable print points (max ~1200pt) while preserving exact aspect ratio
      const maxDim = Math.max(embedded.width, embedded.height);
      const factor = maxDim > 1000 ? 842 / maxDim : 1;
      pageW = embedded.width * factor;
      pageH = embedded.height * factor;
    } else {
      [pageW, pageH] = PAGE_DIMENSIONS[preset];
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    const margin = preset === 'match' ? 0 : 24;
    const availW = Math.max(10, pageW - margin * 2);
    const availH = Math.max(10, pageH - margin * 2);
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return await pdfDoc.save();
}

/**
 * Creates a clean formatted text document PDF (Quick Document / Notice / Letterhead).
 */
export async function createTextDocumentPdf(opts: {
  title: string;
  body: string;
  footerNote?: string;
  preset: Exclude<PdfPagePreset, 'match'>;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(opts.title || 'Bharat Document');
  pdfDoc.setCreator('Bharat Design PDF Studio');

  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const [pageW, pageH] = PAGE_DIMENSIONS[opts.preset];
  const marginX = 52;
  const maxTextW = pageW - marginX * 2;

  let page = pdfDoc.addPage([pageW, pageH]);
  let cursorY = pageH - 64;

  if (opts.title.trim()) {
    page.drawText(opts.title.trim().slice(0, 120), {
      x: marginX,
      y: cursorY,
      size: 20,
      font: boldFont,
      color: rgb(0.08, 0.1, 0.16),
    });
    cursorY -= 14;
    page.drawLine({
      start: { x: marginX, y: cursorY },
      end: { x: pageW - marginX, y: cursorY },
      thickness: 1.5,
      color: rgb(0.85, 0.62, 0.12),
    });
    cursorY -= 26;
  }

  const paragraphs = opts.body.split(/\r?\n/);
  const fontSize = 11.5;
  const lineHeight = 17;

  for (const para of paragraphs) {
    if (!para.trim()) {
      cursorY -= lineHeight * 0.7;
      continue;
    }

    const words = para.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const candWidth = bodyFont.widthOfTextAtSize(candidate, fontSize);
      if (candWidth > maxTextW && currentLine) {
        if (cursorY < 68) {
          page = pdfDoc.addPage([pageW, pageH]);
          cursorY = pageH - 58;
        }
        page.drawText(currentLine, {
          x: marginX,
          y: cursorY,
          size: fontSize,
          font: bodyFont,
          color: rgb(0.15, 0.18, 0.24),
        });
        cursorY -= lineHeight;
        currentLine = word;
      } else {
        currentLine = candidate;
      }
    }

    if (currentLine) {
      if (cursorY < 68) {
        page = pdfDoc.addPage([pageW, pageH]);
        cursorY = pageH - 58;
      }
      page.drawText(currentLine, {
        x: marginX,
        y: cursorY,
        size: fontSize,
        font: bodyFont,
        color: rgb(0.15, 0.18, 0.24),
      });
      cursorY -= lineHeight;
    }
  }

  if (opts.footerNote?.trim()) {
    const pages = pdfDoc.getPages();
    pages.forEach((p, idx) => {
      p.drawText(`${opts.footerNote?.trim()}  ·  Page ${idx + 1} of ${pages.length}`, {
        x: marginX,
        y: 28,
        size: 9,
        font: bodyFont,
        color: rgb(0.45, 0.48, 0.55),
      });
    });
  }

  return await pdfDoc.save();
}

/**
 * Inspects a PDF with pdfjs-dist and renders lightweight preview thumbnails for every page.
 */
export async function renderPdfThumbnails(
  pdfBytes: Uint8Array,
  targetThumbWidth = 220
): Promise<RenderedPdfPage[]> {
  const copy = pdfBytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdf = await loadingTask.promise;
  const results: RenderedPdfPage[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = targetThumbWidth / Math.max(1, baseVp.width);
    const vp = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }
    results.push({
      pageNumber: i,
      thumbnailUrl: canvas.toDataURL('image/png'),
      width: baseVp.width,
      height: baseVp.height,
    });
  }

  await loadingTask.destroy();
  return results;
}

/**
 * Renders a single high-resolution page preview (for signing or detailed editing).
 */
export async function renderPdfPagePreview(
  pdfBytes: Uint8Array,
  pageNumber: number,
  maxPreviewWidth = 760
): Promise<{ dataUrl: string; width: number; height: number; totalPages: number }> {
  const copy = pdfBytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdf = await loadingTask.promise;
  const safePageNum = Math.max(1, Math.min(pageNumber, pdf.numPages));
  const page = await pdf.getPage(safePageNum);
  const baseVp = page.getViewport({ scale: 1 });
  const scale = Math.min(2, maxPreviewWidth / Math.max(1, baseVp.width));
  const vp = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vp.width);
  canvas.height = Math.round(vp.height);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
  }

  const totalPages = pdf.numPages;
  await loadingTask.destroy();
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
    totalPages,
  };
}

/**
 * Builds an edited PDF with page reordering, deletion, duplication, rotation, text annotations, and page numbers.
 */
export async function buildEditedPdf(opts: {
  sourcePdfBytes: Uint8Array;
  pages: EditablePageItem[];
  annotations: TextAnnotationSpec[];
  addPageNumbers: boolean;
  watermarkText?: string;
}): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(opts.sourcePdfBytes);
  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await outDoc.embedFont(StandardFonts.Helvetica);

  const copiedIndices = opts.pages.map((p) => p.originalIndex);
  const copiedPages = await outDoc.copyPages(srcDoc, copiedIndices);

  copiedPages.forEach((page, outIdx) => {
    const spec = opts.pages[outIdx];
    const currentAngle = page.getRotation().angle;
    if (spec.rotationDelta !== 0) {
      page.setRotation(degrees((currentAngle + spec.rotationDelta) % 360));
    }

    const { width, height } = page.getSize();

    // Optional diagonal watermark across all pages
    if (opts.watermarkText?.trim()) {
      const wm = opts.watermarkText.trim().slice(0, 48);
      const wmSize = Math.max(26, Math.min(54, width * 0.08));
      page.drawText(wm, {
        x: width * 0.2,
        y: height * 0.42,
        size: wmSize,
        font,
        color: rgb(0.55, 0.55, 0.6),
        opacity: 0.22,
        rotate: degrees(32),
      });
    }

    // Matching text annotations
    const matchingNotes = opts.annotations.filter(
      (a) => a.pageUid === 'all' || a.pageUid === spec.uid
    );
    for (const note of matchingNotes) {
      const safeText = note.text.trim();
      if (!safeText) continue;
      const textWidth = font.widthOfTextAtSize(safeText, note.fontSize);
      const x = Math.max(12, Math.min(width - textWidth - 12, note.normX * width - textWidth / 2));
      const y = Math.max(14, Math.min(height - note.fontSize - 10, (1 - note.normY) * height));
      page.drawText(safeText, {
        x,
        y,
        size: note.fontSize,
        font,
        color: hexToRgb(note.colorHex),
        opacity: note.opacity,
        rotate: note.rotateDeg ? degrees(note.rotateDeg) : undefined,
      });
    }

    // Optional page numbering
    if (opts.addPageNumbers) {
      const label = `Page ${outIdx + 1} of ${copiedPages.length}`;
      const lw = regularFont.widthOfTextAtSize(label, 9.5);
      page.drawText(label, {
        x: (width - lw) / 2,
        y: 18,
        size: 9.5,
        font: regularFont,
        color: rgb(0.35, 0.38, 0.45),
      });
    }

    outDoc.addPage(page);
  });

  return await outDoc.save();
}

/**
 * Merges multiple PDFs and/or PNG/JPEG files into a single PDF document.
 */
export async function mergeDocumentsToPdf(
  items: Array<{
    name: string;
    kind: 'pdf' | 'png' | 'jpeg';
    bytes: Uint8Array;
  }>
): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  merged.setTitle('Bharat Design Merged PDF');
  merged.setCreator('Bharat Design PDF Studio');

  for (const item of items) {
    if (item.kind === 'pdf') {
      const doc = await PDFDocument.load(item.bytes);
      const copied = await merged.copyPages(doc, doc.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    } else {
      const img =
        item.kind === 'png'
          ? await merged.embedPng(item.bytes)
          : await merged.embedJpg(item.bytes);
      const [pageW, pageH] = PAGE_DIMENSIONS.a4_portrait;
      const page = merged.addPage([pageW, pageH]);
      const margin = 24;
      const scale = Math.min((pageW - margin * 2) / img.width, (pageH - margin * 2) / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      page.drawImage(img, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  return await merged.save();
}

/**
 * Embeds a transparent PNG e-Signature (plus optional timestamp caption) onto target page(s).
 */
export async function signPdfDocument(
  sourcePdfBytes: Uint8Array,
  placement: SignaturePlacementSpec
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(sourcePdfBytes);
  const sigImg = await pdfDoc.embedPng(placement.pngBytes);
  const captionFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const targetIndices = placement.applyToAllPages
    ? pages.map((_, i) => i)
    : [Math.max(0, Math.min(pages.length - 1, placement.pageNumber - 1))];

  for (const idx of targetIndices) {
    const page = pages[idx];
    const { width, height } = page.getSize();
    const drawW = Math.max(60, Math.min(width * 0.65, width * placement.widthRatio));
    const aspect = sigImg.height / Math.max(1, sigImg.width);
    const drawH = drawW * aspect;

    const x = Math.max(10, Math.min(width - drawW - 10, placement.normX * width - drawW / 2));
    const y = Math.max(18, Math.min(height - drawH - 10, (1 - placement.normY) * height - drawH / 2));

    page.drawImage(sigImg, {
      x,
      y,
      width: drawW,
      height: drawH,
    });

    if (placement.captionText?.trim()) {
      page.drawText(placement.captionText.trim().slice(0, 72), {
        x,
        y: Math.max(6, y - 11),
        size: 8.5,
        font: captionFont,
        color: rgb(0.2, 0.24, 0.32),
      });
    }
  }

  return await pdfDoc.save();
}

export function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes.buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
