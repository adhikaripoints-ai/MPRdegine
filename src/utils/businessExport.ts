import QRCode from 'qrcode';
import {
  ShopTransaction,
  InvoiceDraft,
  PaymentMode,
} from '../types/business';
import { buildUpiUri } from './qrcode';
import { createPdfFromImages, triggerPdfDownload } from './pdfStudio';

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportTransactionsToCsv(rows: ShopTransaction[], filename = 'shop-ledger.csv') {
  const header = ['Date', 'Type', 'Item', 'Category', 'Qty', 'Amount', 'PaymentMode'];
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [r.date, r.type, r.item, r.category, r.qty, r.amount, r.paymentMode].map(escape).join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseCsvTransactions(csvText: string): ShopTransaction[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const parsed: ShopTransaction[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]
      .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
      .map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
    if (cols.length < 6) continue;
    const rawType = cols[1].toLowerCase() === 'expense' ? 'expense' : 'sale';
    const amount = Number(cols[5]);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const rawMode = cols[6]?.toUpperCase();
    const paymentMode: PaymentMode =
      rawMode === 'CASH' ? 'Cash' : rawMode === 'CARD' ? 'Card' : 'UPI';

    parsed.push({
      id: `csv-${Date.now()}-${i}`,
      date: cols[0] || new Date().toISOString().slice(0, 10),
      type: rawType,
      item: cols[2] || 'Shop Entry',
      category: cols[3] || 'General',
      qty: Math.max(1, Number(cols[4]) || 1),
      amount,
      paymentMode,
    });
  }
  return parsed;
}

/**
 * Draws a crisp high-resolution Shop Analytics Summary Board PNG for PDF export or canvas insertion.
 */
export async function renderAnalyticsBoardDataUrl(opts: {
  shopTitle: string;
  totalSales: number;
  totalExpenses: number;
  netProfit: number;
  marginPct: number;
  orderCount: number;
  dailySeries: { label: string; sales: number; expense: number }[];
  paymentSplit: { mode: PaymentMode; amount: number }[];
}): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Background
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer card frame
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Header
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('OFFICIAL SHOP BUSINESS ANALYTICS REPORT', 54, 70);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(opts.shopTitle || 'Bharat Shop Ledger', 54, 112);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px sans-serif';
  ctx.fillText(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 940, 74);

  // 4 KPI Cards
  const kpis = [
    { label: 'TOTAL SALES', val: formatInr(opts.totalSales), color: '#10b981' },
    { label: 'TOTAL EXPENSES', val: formatInr(opts.totalExpenses), color: '#fb7185' },
    { label: 'NET PROFIT', val: formatInr(opts.netProfit), color: opts.netProfit >= 0 ? '#fbbf24' : '#f43f5e' },
    { label: 'MARGIN / ORDERS', val: `${opts.marginPct.toFixed(1)}% · ${opts.orderCount} bills`, color: '#38bdf8' },
  ];

  kpis.forEach((k, idx) => {
    const x = 54 + idx * 278;
    const y = 148;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x, y, 258, 116, 16);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(k.label, x + 20, y + 36);

    ctx.fillStyle = k.color;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(k.val, x + 20, y + 84);
  });

  // Chart Box: Daily Sales vs Expenses
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(54, 294, 730, 410, 18);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Revenue vs Expense Trend', 80, 336);

  const series = opts.dailySeries.slice(-7);
  const maxVal = Math.max(
    100,
    ...series.map((d) => Math.max(d.sales, d.expense))
  );
  const chartBaseY = 635;
  const chartHeight = 250;
  const slotW = series.length > 0 ? 660 / series.length : 90;

  series.forEach((d, idx) => {
    const baseX = 86 + idx * slotW;
    const sH = Math.round((d.sales / maxVal) * chartHeight);
    const eH = Math.round((d.expense / maxVal) * chartHeight);

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.roundRect(baseX, chartBaseY - sH, 24, sH, 6);
    ctx.fill();

    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.roundRect(baseX + 28, chartBaseY - eH, 24, eH, 6);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px sans-serif';
    ctx.fillText(d.label, baseX + 4, chartBaseY + 26);
  });

  // Legend
  ctx.fillStyle = '#10b981';
  ctx.fillRect(540, 322, 14, 14);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px sans-serif';
  ctx.fillText('Sales', 562, 334);

  ctx.fillStyle = '#fb7185';
  ctx.fillRect(625, 322, 14, 14);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Expenses', 647, 334);

  // Payment Breakdown Box
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(808, 294, 338, 410, 18);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Sales by Payment Mode', 834, 336);

  const totalPay = Math.max(
    1,
    opts.paymentSplit.reduce((acc, p) => acc + p.amount, 0)
  );
  const payColors: Record<PaymentMode, string> = {
    UPI: '#fbbf24',
    Cash: '#10b981',
    Card: '#38bdf8',
  };

  opts.paymentSplit.forEach((p, idx) => {
    const y = 390 + idx * 96;
    const pct = Math.round((p.amount / totalPay) * 100);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`${p.mode} (${pct}%)`, 836, y);

    ctx.fillStyle = payColors[p.mode];
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(formatInr(p.amount), 985, y);

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(836, y + 16, 282, 16, 8);
    ctx.fill();

    ctx.fillStyle = payColors[p.mode];
    ctx.beginPath();
    ctx.roundRect(836, y + 16, Math.max(8, Math.round((pct / 100) * 282)), 16, 8);
    ctx.fill();
  });

  return canvas.toDataURL('image/png');
}

export async function downloadAnalyticsBoardPdf(dataUrl: string, title: string) {
  const res = await fetch(dataUrl);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const pdfBytes = await createPdfFromImages(
    [{ bytes, mimeType: 'image/png' }],
    'a4_landscape',
    title || 'Shop Analytics Report'
  );
  triggerPdfDownload(pdfBytes, `${(title || 'shop-analytics').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
}

/**
 * Renders an official printable A4 GST Tax Invoice / Quotation PDF (supports Indic text via Canvas).
 */
export async function renderGstInvoiceDataUrl(draft: InvoiceDraft): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Crisp White Paper Sheet
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header Accent Banner
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, 230);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 230, canvas.width, 8);

  // Shop Identity
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(draft.docType, 64, 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(draft.shopName || 'Bharat Store', 64, 118);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    [
      draft.shopGstin ? `GSTIN: ${draft.shopGstin}` : '',
      draft.shopPhone ? `Ph: ${draft.shopPhone}` : '',
    ]
      .filter(Boolean)
      .join('   |   '),
    64,
    158
  );
  if (draft.shopAddress) {
    ctx.fillText(draft.shopAddress.slice(0, 72), 64, 192);
  }

  // Invoice Meta right side
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`#${draft.invoiceNo || 'INV-001'}`, 1176, 98);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Date: ${draft.date}`, 1176, 138);
  ctx.fillText(
    draft.taxMode === 'cgst_sgst' ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)',
    1176,
    174
  );
  ctx.textAlign = 'left';

  // Customer Card
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(64, 272, 1112, 116, 12);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('BILLED TO CUSTOMER', 90, 308);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(draft.customerName || 'Walk-in Customer', 90, 348);

  if (draft.customerPhone) {
    ctx.fillStyle = '#475569';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Phone: ${draft.customerPhone}`, 90, 376);
  }

  // Table Header
  const tableTop = 428;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(64, tableTop, 1112, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('#', 84, tableTop + 34);
  ctx.fillText('ITEM DESCRIPTION', 130, tableTop + 34);
  ctx.fillText('HSN', 560, tableTop + 34);
  ctx.fillText('QTY', 670, tableTop + 34);
  ctx.fillText('RATE', 775, tableTop + 34);
  ctx.fillText('GST%', 910, tableTop + 34);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', 1152, tableTop + 34);
  ctx.textAlign = 'left';

  let subTotal = 0;
  let totalTax = 0;
  let rowY = tableTop + 54;

  draft.items.slice(0, 12).forEach((item, idx) => {
    const base = item.qty * item.rate;
    const tax = (base * item.gstPct) / 100;
    const lineTotal = base + tax;
    subTotal += base;
    totalTax += tax;

    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(64, rowY, 1112, 58);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, rowY + 58);
    ctx.lineTo(1176, rowY + 58);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '19px sans-serif';
    ctx.fillText(`${idx + 1}`, 84, rowY + 36);
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText((item.name || 'Item').slice(0, 32), 130, rowY + 36);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(item.hsn || '-', 560, rowY + 36);
    ctx.fillText(`${item.qty}`, 670, rowY + 36);
    ctx.fillText(formatInr(item.rate), 775, rowY + 36);
    ctx.fillText(`${item.gstPct}%`, 910, rowY + 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(formatInr(lineTotal), 1152, rowY + 36);
    ctx.textAlign = 'left';

    rowY += 58;
  });

  const grandTotal = Math.max(0, subTotal + totalTax - (draft.discountAmount || 0));

  // Totals & UPI QR Section
  const footerTop = Math.max(rowY + 48, 1220);

  // UPI QR if configured
  if (draft.upiId.trim()) {
    try {
      const upiUrl = buildUpiUri(draft.upiId, draft.shopName, grandTotal.toFixed(2));
      const qrDataUrl = await QRCode.toDataURL(upiUrl, { width: 220, margin: 1 });
      const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = qrDataUrl;
      });
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(64, footerTop, 280, 290, 14);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();

      ctx.drawImage(qrImg, 94, footerTop + 20, 220, 220);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('SCAN TO PAY VIA UPI', 112, footerTop + 266);
    } catch {
      // skip QR on unexpected failure
    }
  }

  // Summary Box right side
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(690, footerTop, 486, 290, 14);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  const summaryRows: [string, string][] = [
    ['Taxable Subtotal', formatInr(subTotal)],
    ...(draft.taxMode === 'cgst_sgst'
      ? ([
          ['CGST', formatInr(totalTax / 2)],
          ['SGST', formatInr(totalTax / 2)],
        ] as [string, string][])
      : ([['IGST', formatInr(totalTax)]] as [string, string][])),
    ...(draft.discountAmount > 0
      ? ([['Discount', `- ${formatInr(draft.discountAmount)}`]] as [string, string][])
      : []),
  ];

  summaryRows.forEach(([label, value], i) => {
    const sy = footerTop + 48 + i * 38;
    ctx.fillStyle = '#475569';
    ctx.font = '20px sans-serif';
    ctx.fillText(label, 720, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(value, 1146, sy);
    ctx.textAlign = 'left';
  });

  // Grand Total Highlight Strip
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(710, footerTop + 204, 446, 66, 10);
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('GRAND TOTAL', 734, footerTop + 245);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(formatInr(grandTotal), 1136, footerTop + 247);
  ctx.textAlign = 'left';

  // Authorized Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '18px sans-serif';
  ctx.fillText('Thank you for your business!', 64, 1684);
  ctx.textAlign = 'right';
  ctx.fillText(`For ${draft.shopName || 'Authorized Signatory'}`, 1176, 1684);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

export async function downloadGstInvoicePdf(draft: InvoiceDraft) {
  const dataUrl = await renderGstInvoiceDataUrl(draft);
  const res = await fetch(dataUrl);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const pdfBytes = await createPdfFromImages(
    [{ bytes, mimeType: 'image/png' }],
    'a4_portrait',
    `${draft.docType} ${draft.invoiceNo}`
  );
  triggerPdfDownload(
    pdfBytes,
    `${(draft.invoiceNo || 'invoice').toLowerCase().replace(/[^a-z0-9-]+/g, '-')}.pdf`
  );
}

/**
 * Generates a printable Shop Shelf Price Tag PNG ready to add onto the design canvas.
 */
export function renderShopPriceTagDataUrl(tag: {
  shopName: string;
  productName: string;
  mrp: number;
  offerPrice: number;
  unit: string;
  sku: string;
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean White Tag with Bold Retail Header
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 720, 460);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 720, 96);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText((tag.shopName || 'SPECIAL OFFER').toUpperCase(), 32, 42);

  const savePct =
    tag.mrp > tag.offerPrice && tag.mrp > 0
      ? Math.round(((tag.mrp - tag.offerPrice) / tag.mrp) * 100)
      : 0;
  if (savePct > 0) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(515, 22, 175, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`SAVE ${savePct}%`, 542, 56);
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(tag.productName || 'Product Item', 32, 168);

  ctx.fillStyle = '#475569';
  ctx.font = '24px sans-serif';
  ctx.fillText(`Pack / Unit: ${tag.unit || '1 pc'}`, 32, 212);

  // Strike MRP
  if (tag.mrp > tag.offerPrice) {
    const mrpStr = `MRP ${formatInr(tag.mrp)}`;
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(mrpStr, 32, 286);
    const mw = ctx.measureText(mrpStr).width;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, 276);
    ctx.lineTo(36 + mw, 276);
    ctx.stroke();
  }

  // Offer Price
  ctx.fillStyle = '#15803d';
  ctx.font = 'bold 88px sans-serif';
  ctx.fillText(formatInr(tag.offerPrice), 32, 396);

  // SKU Box
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(480, 355, 208, 66);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`SKU: ${tag.sku || 'BD-101'}`, 498, 395);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 714, 454);

  return canvas.toDataURL('image/png');
}
