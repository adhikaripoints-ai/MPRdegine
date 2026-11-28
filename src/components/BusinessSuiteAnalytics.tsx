import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  RefreshCw,
  Download,
  FileSpreadsheet,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileText,
  ArrowUpRight,
  Package,
  ReceiptIndianRupee,
  TrendingUp,
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { authFetch } from '../utils/authFetch';
import {
  AnalyticsTimeRange,
  BusinessAnalyticsResponse,
  GstInvoiceHistoryItem,
  GstInvoiceStatus,
  InventoryHealthStatus,
} from '../../shared/businessAnalytics';
import {
  formatInr,
  downloadGstInvoicePdf,
  renderAnalyticsBoardDataUrl,
  downloadAnalyticsBoardPdf,
} from '../utils/businessExport';

interface BusinessSuiteAnalyticsProps {
  onOpenFullSuite?: () => void;
}

type StatusFilter = 'All' | GstInvoiceStatus;

export const BusinessSuiteAnalytics: React.FC<BusinessSuiteAnalyticsProps> = ({
  onOpenFullSuite,
}) => {
  const { lang } = useLanguage();
  const [range, setRange] = useState<AnalyticsTimeRange>('7d');
  const [data, setData] = useState<BusinessAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  // Interactive UI controls
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [inventoryCategory, setInventoryCategory] = useState<string>('All');
  const [invoiceSearch, setInvoiceSearch] = useState<string>('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<StatusFilter>('All');
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);
  const [exportingBoard, setExportingBoard] = useState<boolean>(false);

  const fetchAnalytics = useCallback(
    async (targetRange: AnalyticsTimeRange, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await authFetch(`/api/business-analytics?range=${encodeURIComponent(targetRange)}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: Unable to load store analytics`);
        }
        const json = (await res.json()) as BusinessAnalyticsResponse & { success?: boolean; error?: string };
        if (!json || !Array.isArray(json.salesSeries) || !Array.isArray(json.inventory) || !Array.isArray(json.gstInvoices)) {
          throw new Error(json?.error || 'Invalid analytics payload received from server');
        }
        setData(json);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to fetch store sales and GST invoice data.';
        setError(msg);
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAnalytics(range, controller.signal);
    return () => controller.abort();
  }, [range, refreshTick, fetchAnalytics]);

  const inventoryCategories = useMemo(() => {
    if (!data) return ['All'];
    const unique = Array.from(new Set(data.inventory.map((item) => item.category)));
    return ['All', ...unique];
  }, [data]);

  const filteredInventory = useMemo(() => {
    if (!data) return [];
    const list =
      inventoryCategory === 'All'
        ? data.inventory
        : data.inventory.filter((item) => item.category === inventoryCategory);
    // Prioritize critical/low-stock items first so store owners spot restocks immediately
    const priority: Record<InventoryHealthStatus, number> = {
      Critical: 0,
      'Low Stock': 1,
      'In Stock': 2,
    };
    return [...list].sort((a, b) => priority[a.status] - priority[b.status]);
  }, [data, inventoryCategory]);

  const filteredInvoices = useMemo(() => {
    if (!data) return [];
    const q = invoiceSearch.trim().toLowerCase();
    return data.gstInvoices.filter((inv) => {
      if (invoiceStatusFilter !== 'All' && inv.status !== invoiceStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerGstin.toLowerCase().includes(q) ||
        inv.paymentMode.toLowerCase().includes(q)
      );
    });
  }, [data, invoiceSearch, invoiceStatusFilter]);

  const handleExportCsv = () => {
    if (!data) return;
    const header = [
      'InvoiceNo',
      'Date',
      'CustomerName',
      'CustomerGSTIN',
      'TaxMode',
      'TaxableValue',
      'CGST',
      'SGST',
      'IGST',
      'TotalGST',
      'TotalAmount',
      'PaymentMode',
      'Status',
    ];
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...filteredInvoices.map((inv) =>
        [
          inv.invoiceNo,
          inv.date,
          inv.customerName,
          inv.customerGstin,
          inv.taxMode.toUpperCase(),
          inv.taxableValue,
          inv.cgstAmount,
          inv.sgstAmount,
          inv.igstAmount,
          inv.totalGst,
          inv.totalAmount,
          inv.paymentMode,
          inv.status,
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gst-invoices-${range}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadBoardPdf = async () => {
    if (!data) return;
    setExportingBoard(true);
    try {
      const marginPct =
        data.summary.grossSales > 0
          ? (data.summary.netProfit / data.summary.grossSales) * 100
          : 0;
      const boardUrl = await renderAnalyticsBoardDataUrl({
        shopTitle: data.store.name,
        totalSales: data.summary.grossSales,
        totalExpenses: data.summary.totalExpenses,
        netProfit: data.summary.netProfit,
        marginPct,
        orderCount: data.summary.orderCount,
        dailySeries: data.salesSeries.map((p) => ({
          label: p.label,
          sales: p.sales,
          expense: p.expenses,
        })),
        paymentSplit: data.paymentBreakdown.map((p) => ({
          mode: p.mode,
          amount: p.amount,
        })),
      });
      await downloadAnalyticsBoardPdf(boardUrl, `${data.store.name}-Analytics-${range}`);
    } finally {
      setExportingBoard(false);
    }
  };

  const handleDownloadInvoicePdf = async (inv: GstInvoiceHistoryItem) => {
    if (!data) return;
    setDownloadingInvoiceId(inv.id);
    try {
      await downloadGstInvoicePdf({
        docType: 'TAX INVOICE',
        invoiceNo: inv.invoiceNo,
        date: inv.date,
        shopName: data.store.name,
        shopGstin: data.store.gstin,
        shopPhone: data.store.phone,
        shopAddress: data.store.location,
        upiId: data.store.upiId,
        customerName: inv.customerName,
        customerPhone: inv.customerPhone,
        taxMode: inv.taxMode,
        discountAmount: 0,
        items: inv.items,
      });
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const maxChartValue = useMemo(() => {
    if (!data || data.salesSeries.length === 0) return 10000;
    return Math.max(
      1000,
      ...data.salesSeries.map((pt) => Math.max(pt.sales, pt.expenses))
    );
  }, [data]);

  const activeHoverPoint =
    data && hoveredIdx !== null && data.salesSeries[hoveredIdx]
      ? data.salesSeries[hoveredIdx]
      : null;

  return (
    <section
      aria-label="Business Suite Analytics"
      className="space-y-5 text-slate-100"
    >
      {/* Top Bar Contract: Store context left, single-line controls right */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-400 uppercase tracking-wider">
              {pickText(lang, {
                en: 'Business Suite Analytics',
                hi: 'बिज़नेस सूट एनालिटिक्स',
                bn: 'বিজনেস স্যুট অ্যানালিটিক্স',
              })}
            </span>
            <span>·</span>
            <span className="font-mono tabular-nums text-slate-300">
              {data ? `GSTIN ${data.store.gstin}` : 'GSTIN 19AABCU9603R1ZM'}
            </span>
          </div>
          <h2 className="text-lg font-bold text-white truncate mt-0.5">
            {data ? data.store.name : 'Bharat Super Mart & Gifts'}
            <span className="text-xs font-normal text-slate-400 ml-2">
              {data ? data.store.location : 'Station Road, Kolkata, West Bengal'}
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Segmented Timeframe Selector */}
          <div
            role="group"
            aria-label="Timeframe"
            className="inline-flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5"
          >
            {(
              [
                { id: '7d', label: pickText(lang, { en: '7D', hi: '7 दिन', bn: '৭ দিন' }) },
                { id: '30d', label: pickText(lang, { en: '30D', hi: '30 दिन', bn: '৩০ দিন' }) },
                { id: '90d', label: pickText(lang, { en: '90D', hi: '90 दिन', bn: '৯০ দিন' }) },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  range === opt.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{pickText(lang, { en: 'Refresh', hi: 'रीफ्रेश', bn: 'রিফ্রেশ' })}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadBoardPdf}
            disabled={!data || loading || exportingBoard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {exportingBoard
                ? pickText(lang, { en: 'Exporting...', hi: 'बन रहा है...', bn: 'তৈরি হচ্ছে...' })
                : pickText(lang, { en: 'Report PDF', hi: 'रिपोर्ट PDF', bn: 'রিপোর্ট PDF' })}
            </span>
          </button>

          {onOpenFullSuite && (
            <button
              type="button"
              onClick={onOpenFullSuite}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-950 border border-amber-500/40 hover:border-amber-400 text-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{pickText(lang, { en: 'Manage POS & Stock', hi: 'स्टॉक/बिल खोलें', bn: 'POS ও স্টক খুলুন' })}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && !loading && (
        <div className="p-4 bg-rose-950/30 border border-rose-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">
                {pickText(lang, {
                  en: 'Could not load store analytics',
                  hi: 'स्टोर एनालिटिक्स लोड नहीं हो सका',
                  bn: 'স্টোর অ্যানালিটিক্স লোড করা যায়নি',
                })}
              </div>
              <div className="text-rose-300/90 mt-0.5">{error}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="px-3 py-1.5 bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {pickText(lang, { en: 'Retry Fetch', hi: 'पुनः प्रयास करें', bn: 'আবার চেষ্টা করুন' })}
          </button>
        </div>
      )}

      {/* Loading Skeleton State matching exact geometry */}
      {loading && (
        <div className="space-y-5 animate-pulse" aria-busy="true">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="h-[88px] bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="h-3 w-24 bg-slate-800 rounded" />
                <div className="h-6 w-32 bg-slate-800 rounded" />
                <div className="h-2.5 w-20 bg-slate-900 rounded" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 h-[310px] bg-slate-950 border border-slate-800 rounded-xl p-4" />
            <div className="lg:col-span-5 h-[310px] bg-slate-950 border border-slate-800 rounded-xl p-4" />
          </div>
          <div className="h-[260px] bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            {[0, 1, 2, 3].map((r) => (
              <div key={r} className="h-9 bg-slate-900 rounded" />
            ))}
          </div>
        </div>
      )}

      {/* Populated Dashboard View */}
      {!loading && data && (
        <>
          {/* 4-Metric KPI Summary Strip (Single Elevation, Tabular Figures) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between min-h-[92px]">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {pickText(lang, {
                    en: 'Gross Store Sales',
                    hi: 'कुल स्टोर बिक्री',
                    bn: 'মোট স্টোর বিক্রি',
                  })}
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              </div>
              <div className="text-xl font-bold text-white tabular-nums font-mono mt-1">
                {formatInr(data.summary.grossSales)}
              </div>
              <div className="text-[11px] text-emerald-400 tabular-nums mt-1">
                +{data.summary.salesGrowthPct.toFixed(1)}% · {data.summary.orderCount}{' '}
                {pickText(lang, { en: 'orders', hi: 'ऑर्डर', bn: 'অর্ডার' })}
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between min-h-[92px]">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {pickText(lang, {
                    en: 'Net Taxable Revenue',
                    hi: 'कर योग्य आय',
                    bn: 'করযোগ্য বিক্রয়',
                  })}
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {pickText(lang, { en: 'Avg', hi: 'औसत', bn: 'গড়' })} {formatInr(data.summary.avgOrderValue)}
                </span>
              </div>
              <div className="text-xl font-bold text-white tabular-nums font-mono mt-1">
                {formatInr(data.summary.netTaxableSales)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums mt-1">
                {pickText(lang, { en: 'Profit', hi: 'मुनाफ़ा', bn: 'লাভ' })}{' '}
                <span className="text-amber-300 font-semibold">
                  {formatInr(data.summary.netProfit)}
                </span>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between min-h-[92px]">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {pickText(lang, {
                    en: 'GST Collected',
                    hi: 'कुल GST संग्रह',
                    bn: 'সংগৃহীত GST',
                  })}
                </span>
                <ReceiptIndianRupee className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              </div>
              <div className="text-xl font-bold text-amber-300 tabular-nums font-mono mt-1">
                {formatInr(data.summary.totalGstCollected)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums mt-1">
                CGST + SGST / IGST · {data.gstInvoices.length}{' '}
                {pickText(lang, { en: 'invoices', hi: 'बिल', bn: 'চালান' })}
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between min-h-[92px]">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {pickText(lang, {
                    en: 'Stock Reorder Alerts',
                    hi: 'कम स्टॉक अलर्ट',
                    bn: 'স্টক সতর্কতা',
                  })}
                </span>
                <Package className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              </div>
              <div className="text-xl font-bold text-white tabular-nums font-mono mt-1">
                {data.summary.criticalStockCount + data.summary.lowStockCount}{' '}
                <span className="text-xs font-normal text-slate-400">
                  / {data.inventory.length} SKUs
                </span>
              </div>
              <div className="text-[11px] tabular-nums mt-1 flex items-center gap-2">
                <span className="text-rose-400 font-medium">
                  {data.summary.criticalStockCount} Critical
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-amber-400 font-medium">
                  {data.summary.lowStockCount} Low Stock
                </span>
              </div>
            </div>
          </div>

          {/* Middle Grid: Store Sales Trend Chart (Left) + Inventory Levels (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Store Sales Data Visualization */}
            <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {pickText(lang, {
                      en: 'Store Sales vs Operating Expenses',
                      hi: 'स्टोर बिक्री बनाम खर्च',
                      bn: 'স্টোর বিক্রি বনাম খরচ',
                    })}
                  </h3>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {activeHoverPoint
                      ? `${activeHoverPoint.label} (${activeHoverPoint.date}) · Sales ${formatInr(activeHoverPoint.sales)} · Expenses ${formatInr(activeHoverPoint.expenses)} · ${activeHoverPoint.orders} orders`
                      : pickText(lang, {
                          en: 'Hover or tap any bar for daily revenue, expenses & GST breakdown',
                          hi: 'दैनिक बिक्री, खर्च और GST देखने के लिए बार पर होवर करें',
                          bn: 'দৈনিক বিক্রি, খরচ ও GST দেখতে বারে হোভার করুন',
                        })}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                    {pickText(lang, { en: 'Sales', hi: 'बिक्री', bn: 'বিক্রি' })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/80 inline-block" />
                    {pickText(lang, { en: 'Expenses', hi: 'खर्च', bn: 'খরচ' })}
                  </span>
                </div>
              </div>

              {/* Clean SVG Bar Chart */}
              <div className="mt-4 w-full overflow-x-auto">
                <div className="min-w-[440px]">
                  <svg
                    viewBox="0 0 600 200"
                    className="w-full h-[195px] select-none"
                    role="img"
                    aria-label="Store sales and expenses chart"
                  >
                    {[0.25, 0.5, 0.75, 1].map((ratio) => {
                      const y = Math.round(166 - ratio * 140);
                      const tickVal = Math.round(maxChartValue * ratio);
                      return (
                        <g key={ratio}>
                          <line
                            x1={52}
                            y1={y}
                            x2={590}
                            y2={y}
                            stroke="#1e293b"
                            strokeDasharray="3 3"
                          />
                          <text
                            x={46}
                            y={y + 4}
                            textAnchor="end"
                            fill="#64748b"
                            fontSize="10"
                            fontFamily="monospace"
                          >
                            {tickVal >= 1000 ? `${Math.round(tickVal / 1000)}k` : tickVal}
                          </text>
                        </g>
                      );
                    })}
                    <line x1={52} y1={166} x2={590} y2={166} stroke="#334155" />

                    {data.salesSeries.map((pt, idx) => {
                      const slotW = 532 / Math.max(1, data.salesSeries.length);
                      const groupX = 56 + idx * slotW + slotW * 0.16;
                      const barW = Math.min(20, Math.max(10, slotW * 0.28));
                      const sHeight = Math.max(4, Math.round((pt.sales / maxChartValue) * 140));
                      const eHeight = Math.max(4, Math.round((pt.expenses / maxChartValue) * 140));
                      const isActive = hoveredIdx === idx;

                      return (
                        <g
                          key={pt.date + pt.label}
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onMouseLeave={() => setHoveredIdx(null)}
                          onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={groupX - 4}
                            y={18}
                            width={barW * 2 + 12}
                            height={152}
                            fill={isActive ? 'rgba(245, 158, 11, 0.08)' : 'transparent'}
                            rx={4}
                          />
                          <rect
                            x={groupX}
                            y={166 - sHeight}
                            width={barW}
                            height={sHeight}
                            rx={3}
                            fill={isActive ? '#34d399' : '#10b981'}
                          />
                          <rect
                            x={groupX + barW + 4}
                            y={166 - eHeight}
                            width={barW}
                            height={eHeight}
                            rx={3}
                            fill={isActive ? '#fb7185' : 'rgba(244, 63, 94, 0.8)'}
                          />
                          <text
                            x={groupX + barW + 2}
                            y={184}
                            textAnchor="middle"
                            fill={isActive ? '#fbbf24' : '#94a3b8'}
                            fontSize="10"
                          >
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* Payment Breakdown Strip */}
              <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {pickText(lang, {
                      en: 'Collection Mix by Payment Mode',
                      hi: 'भुगतान माध्यम के अनुसार बिक्री',
                      bn: 'পেমেন্ট মাধ্যম অনুযায়ী বিক্রি',
                    })}
                  </span>
                  <span className="tabular-nums font-mono text-slate-300">
                    {formatInr(data.summary.grossSales)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-900">
                  <div
                    style={{ width: `${data.paymentBreakdown[0]?.sharePct ?? 56}%` }}
                    className="bg-amber-400"
                    title="UPI"
                  />
                  <div
                    style={{ width: `${data.paymentBreakdown[1]?.sharePct ?? 27}%` }}
                    className="bg-emerald-500"
                    title="Cash"
                  />
                  <div
                    style={{ width: `${data.paymentBreakdown[2]?.sharePct ?? 17}%` }}
                    className="bg-sky-400"
                    title="Card"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                  {data.paymentBreakdown.map((pm) => (
                    <div key={pm.mode} className="flex items-center gap-1.5 text-slate-300">
                      <span
                        className={`w-2 h-2 rounded-xs ${
                          pm.mode === 'UPI'
                            ? 'bg-amber-400'
                            : pm.mode === 'Cash'
                            ? 'bg-emerald-500'
                            : 'bg-sky-400'
                        }`}
                      />
                      <span className="font-semibold text-white">{pm.mode}</span>
                      <span className="text-slate-400 font-mono">
                        {formatInr(pm.amount)} ({pm.sharePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Inventory Levels Panel */}
            <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {pickText(lang, {
                      en: 'Inventory Levels',
                      hi: 'इन्वेंटरी और स्टॉक स्तर',
                      bn: 'ইনভেন্টরি ও স্টকের অবস্থা',
                    })}
                  </h3>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {filteredInventory.length}{' '}
                    {pickText(lang, { en: 'SKUs tracked', hi: 'SKU ट्रैक किए गए', bn: 'SKU তালিকাভুক্ত' })}
                  </p>
                </div>

                <select
                  aria-label="Filter inventory category"
                  value={inventoryCategory}
                  onChange={(e) => setInventoryCategory(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-500"
                >
                  {inventoryCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3 space-y-2.5 overflow-y-auto max-h-[268px] pr-1">
                {filteredInventory.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No inventory items in this category.
                  </div>
                ) : (
                  filteredInventory.map((item) => {
                    const maxMeter = Math.max(item.reorderLevel * 2, item.stock, 10);
                    const pct = Math.min(100, Math.max(6, Math.round((item.stock / maxMeter) * 100)));
                    const barColor =
                      item.status === 'Critical'
                        ? 'bg-rose-500'
                        : item.status === 'Low Stock'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';
                    const textColor =
                      item.status === 'Critical'
                        ? 'text-rose-400'
                        : item.status === 'Low Stock'
                        ? 'text-amber-400'
                        : 'text-emerald-400';

                    return (
                      <div
                        key={item.id}
                        className="py-2 border-b border-slate-800/70 last:border-b-0 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              <span className="font-mono text-slate-300">{item.sku}</span>
                              <span className="mx-1.5">·</span>
                              <span>{item.category}</span>
                              <span className="mx-1.5">·</span>
                              <span className="font-mono">{formatInr(item.unitPrice)}/{item.unit}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-bold font-mono tabular-nums text-white">
                              {item.stock} / {item.reorderLevel}{' '}
                              <span className="text-[10px] font-sans font-normal text-slate-400">
                                min
                              </span>
                            </div>
                            <div className={`text-[11px] font-semibold ${textColor}`}>
                              {item.status}
                            </div>
                          </div>
                        </div>

                        <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} transition-all`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* GST Invoice History Table */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {pickText(lang, {
                    en: 'GST Invoice History',
                    hi: 'GST इनवॉइस इतिहास',
                    bn: 'GST চালান ও বিলের ইতিহাস',
                  })}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {pickText(lang, {
                    en: 'CGST/SGST and IGST ledger with direct printable A4 Tax Invoice PDF export',
                    hi: 'CGST/SGST और IGST विवरण सहित प्रिंट करने योग्य A4 GST बिल PDF',
                    bn: 'CGST/SGST ও IGST হিসাবসহ সরাসরি প্রিন্টযোগ্য A4 GST বিল PDF',
                  })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'Search invoice, customer, GSTIN...',
                      hi: 'बिल, ग्राहक या GSTIN खोजें...',
                      bn: 'চালান, ক্রেতা বা GSTIN খুঁজুন...',
                    })}
                    className="pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500 w-52 sm:w-60"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Filter GST invoice status"
                  className="inline-flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5"
                >
                  {(['All', 'Filed', 'Paid', 'Pending'] as const).map((statusOpt) => (
                    <button
                      key={statusOpt}
                      type="button"
                      onClick={() => setInvoiceStatusFilter(statusOpt)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        invoiceStatusFilter === statusOpt
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {statusOpt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredInvoices.length === 0 ? (
              <div className="p-8 text-center space-y-2.5">
                <p className="text-xs text-slate-400">
                  {pickText(lang, {
                    en: 'No GST invoices match your current search or status filter.',
                    hi: 'आपकी खोज से मेल खाने वाला कोई GST बिल नहीं मिला।',
                    bn: 'আপনার খোঁজের সাথে কোনো GST চালান মেলেনি।',
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setInvoiceSearch('');
                    setInvoiceStatusFilter('All');
                  }}
                  className="px-3 py-1.5 bg-slate-900 border border-slate-700 hover:border-amber-500 text-xs font-semibold text-amber-300 rounded-lg cursor-pointer"
                >
                  {pickText(lang, {
                    en: 'Clear Filters',
                    hi: 'फ़िल्टर हटाएँ',
                    bn: 'ফিল্টার মুছুন',
                  })}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-4 font-semibold">Invoice #</th>
                      <th className="py-2.5 px-3 font-semibold">Date</th>
                      <th className="py-2.5 px-3 font-semibold">Customer &amp; GSTIN</th>
                      <th className="py-2.5 px-3 font-semibold">Tax Type</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Taxable</th>
                      <th className="py-2.5 px-3 font-semibold text-right">GST</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredInvoices.map((inv) => {
                      const statusConfig =
                        inv.status === 'Filed'
                          ? { color: 'text-emerald-400', Icon: CheckCircle2, label: 'GSTR-1 Filed' }
                          : inv.status === 'Paid'
                          ? { color: 'text-sky-400', Icon: CheckCircle2, label: 'Paid' }
                          : { color: 'text-amber-400', Icon: Clock3, label: 'Pending' };
                      const StatusIcon = statusConfig.Icon;

                      return (
                        <tr
                          key={inv.id}
                          className="h-11 hover:bg-slate-900/60 transition-colors"
                        >
                          <td className="py-2 px-4 font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                            {inv.invoiceNo}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                            {inv.date}
                          </td>
                          <td className="py-2 px-3 min-w-[180px]">
                            <div className="font-medium text-slate-100 truncate max-w-[220px]">
                              {inv.customerName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                              {inv.customerGstin} · {inv.paymentMode}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                            {inv.taxMode === 'cgst_sgst' ? 'CGST + SGST' : 'IGST'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {formatInr(inv.taxableValue)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-amber-300 whitespace-nowrap">
                            {formatInr(inv.totalGst)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                            {formatInr(inv.totalAmount)}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 font-semibold ${statusConfig.color}`}>
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{statusConfig.label}</span>
                            </span>
                          </td>
                          <td className="py-2 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleDownloadInvoicePdf(inv)}
                              disabled={downloadingInvoiceId === inv.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 border border-slate-700 hover:border-amber-500 text-slate-200 hover:text-amber-300 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <FileText className="w-3 h-3" />
                              <span>{downloadingInvoiceId === inv.id ? '...' : 'PDF'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};
