import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  BarChart3,
  ReceiptIndianRupee,
  Package,
  Calculator,
  Plus,
  Trash2,
  Download,
  Upload,
  Layers,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Wallet,
  BookOpen,
  Tag,
  Sparkles,
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import {
  ShopTransaction,
  InventoryItem,
  KhataEntry,
  InvoiceDraft,
  PaymentMode,
} from '../types/business';
import {
  formatInr,
  exportTransactionsToCsv,
  parseCsvTransactions,
  renderAnalyticsBoardDataUrl,
  downloadAnalyticsBoardPdf,
  renderGstInvoiceDataUrl,
  downloadGstInvoicePdf,
  renderShopPriceTagDataUrl,
} from '../utils/businessExport';

interface BusinessSuiteModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultShopName?: string;
  onAddToCanvas: (dataUrl: string, label?: string) => void;
}

type SuiteTab = 'analytics' | 'invoice' | 'inventory' | 'calculators';

const STORAGE_KEYS = {
  shopName: 'bharat_biz_shop_name_v1',
  ledger: 'bharat_biz_ledger_v1',
  inventory: 'bharat_biz_inventory_v1',
  khata: 'bharat_biz_khata_v1',
  invoice: 'bharat_biz_invoice_draft_v1',
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function dayOffsetIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function buildStarterLedger(): ShopTransaction[] {
  return [
    { id: 'tx-1', date: dayOffsetIso(4), type: 'sale', item: 'Festive Mithai Box 1kg', category: 'Sweets', qty: 6, amount: 3600, paymentMode: 'UPI' },
    { id: 'tx-2', date: dayOffsetIso(4), type: 'expense', item: 'Wholesale Sugar & Ghee', category: 'Raw Material', qty: 1, amount: 1850, paymentMode: 'Cash' },
    { id: 'tx-3', date: dayOffsetIso(3), type: 'sale', item: 'Family Snacks Combo', category: 'Bakery', qty: 9, amount: 4050, paymentMode: 'UPI' },
    { id: 'tx-4', date: dayOffsetIso(2), type: 'sale', item: 'Corporate Gift Hamper', category: 'Gift Pack', qty: 4, amount: 5200, paymentMode: 'Card' },
    { id: 'tx-5', date: dayOffsetIso(2), type: 'expense', item: 'Packaging Boxes & Ribbon', category: 'Supplies', qty: 50, amount: 1100, paymentMode: 'UPI' },
    { id: 'tx-6', date: dayOffsetIso(1), type: 'sale', item: 'Dry Fruit Ladoo Pack', category: 'Sweets', qty: 8, amount: 4400, paymentMode: 'Cash' },
    { id: 'tx-7', date: dayOffsetIso(0), type: 'sale', item: 'Daily Counter Sales', category: 'Counter', qty: 14, amount: 6150, paymentMode: 'UPI' },
  ];
}

function buildStarterInventory(): InventoryItem[] {
  return [
    { id: 'inv-1', name: 'Kaju Katli Gift Box (500g)', sku: 'SW-101', category: 'Sweets', stock: 24, reorderLevel: 8, buyPrice: 310, sellPrice: 480 },
    { id: 'inv-2', name: 'Printed Packing Box (Large)', sku: 'PK-204', category: 'Packaging', stock: 5, reorderLevel: 15, buyPrice: 18, sellPrice: 30 },
    { id: 'inv-3', name: 'Assorted Dry Fruit Jar', sku: 'DF-309', category: 'Gifts', stock: 12, reorderLevel: 6, buyPrice: 420, sellPrice: 650 },
  ];
}

function buildStarterKhata(): KhataEntry[] {
  return [
    { id: 'kh-1', customerName: 'Ramesh Traders', phone: '9830011223', note: 'Event sweet order balance', givenAmount: 4500, receivedAmount: 2000, updatedAt: dayOffsetIso(1) },
    { id: 'kh-2', customerName: 'Ananya Studio', phone: '9874455661', note: 'Office tea & snacks bill', givenAmount: 1800, receivedAmount: 1800, updatedAt: dayOffsetIso(0) },
  ];
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const BusinessSuiteModal: React.FC<BusinessSuiteModalProps> = ({
  isOpen,
  onClose,
  defaultShopName,
  onAddToCanvas,
}) => {
  const { lang } = useLanguage();
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<SuiteTab>('analytics');
  const [shopTitle, setShopTitle] = useState<string>(() =>
    loadJson<string>(STORAGE_KEYS.shopName, defaultShopName || 'Bharat Super Mart')
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyExport, setBusyExport] = useState<boolean>(false);

  // 1. Ledger & Analytics state
  const [ledger, setLedger] = useState<ShopTransaction[]>(() =>
    loadJson<ShopTransaction[]>(STORAGE_KEYS.ledger, buildStarterLedger())
  );
  const [txType, setTxType] = useState<'sale' | 'expense'>('sale');
  const [txDate, setTxDate] = useState<string>(todayIso());
  const [txItem, setTxItem] = useState<string>('');
  const [txCat, setTxCat] = useState<string>('General');
  const [txQty, setTxQty] = useState<number>(1);
  const [txAmount, setTxAmount] = useState<string>('');
  const [txPay, setTxPay] = useState<PaymentMode>('UPI');
  const [ledgerFilter, setLedgerFilter] = useState<string>('');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  // 2. GST Invoice & Quote state
  const [invoice, setInvoice] = useState<InvoiceDraft>(() =>
    loadJson<InvoiceDraft>(STORAGE_KEYS.invoice, {
      docType: 'TAX INVOICE',
      invoiceNo: `INV-${String(Math.floor(100 + Math.random() * 900))}`,
      date: todayIso(),
      shopName: defaultShopName || 'Bharat Super Mart',
      shopGstin: '19AABCU9603R1ZM',
      shopPhone: '+91 98300 00000',
      shopAddress: 'Station Road, Kolkata, West Bengal',
      upiId: '',
      customerName: 'Walk-in Customer',
      customerPhone: '',
      taxMode: 'cgst_sgst',
      discountAmount: 0,
      items: [
        { id: 'li-1', name: 'Special Gift Combo', hsn: '2106', qty: 2, rate: 500, gstPct: 5 },
      ],
    })
  );

  // 3. Inventory & Khata state
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadJson<InventoryItem[]>(STORAGE_KEYS.inventory, buildStarterInventory())
  );
  const [newInv, setNewInv] = useState({ name: '', sku: '', stock: 10, reorderLevel: 5, buyPrice: 100, sellPrice: 150 });
  const [khata, setKhata] = useState<KhataEntry[]>(() =>
    loadJson<KhataEntry[]>(STORAGE_KEYS.khata, buildStarterKhata())
  );
  const [newKhata, setNewKhata] = useState({ customerName: '', phone: '', note: '', givenAmount: '', receivedAmount: '' });

  // 4. Office Calculators & Price Tag state
  const [gstBase, setGstBase] = useState<string>('1000');
  const [gstRate, setGstRate] = useState<number>(18);
  const [gstInclusive, setGstInclusive] = useState<boolean>(false);

  const [costPrice, setCostPrice] = useState<string>('400');
  const [sellPriceCalc, setSellPriceCalc] = useState<string>('550');

  const [loanAmt, setLoanAmt] = useState<string>('200000');
  const [loanRate, setLoanRate] = useState<string>('11.5');
  const [loanMonths, setLoanMonths] = useState<string>('24');

  const [tagProduct, setTagProduct] = useState<string>('Special Basmati Rice');
  const [tagMrp, setTagMrp] = useState<string>('750');
  const [tagOffer, setTagOffer] = useState<string>('599');
  const [tagUnit, setTagUnit] = useState<string>('5 kg Pack');
  const [tagSku, setTagSku] = useState<string>('GR-501');

  // Persist to localStorage cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.shopName, JSON.stringify(shopTitle));
      localStorage.setItem(STORAGE_KEYS.ledger, JSON.stringify(ledger));
      localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventory));
      localStorage.setItem(STORAGE_KEYS.khata, JSON.stringify(khata));
      localStorage.setItem(STORAGE_KEYS.invoice, JSON.stringify(invoice));
    } catch {
      // ignore storage quota errors
    }
  }, [shopTitle, ledger, inventory, khata, invoice]);

  // Analytics Aggregations
  const analytics = useMemo(() => {
    let totalSales = 0;
    let totalExpenses = 0;
    let saleCount = 0;
    const byDate = new Map<string, { sales: number; expense: number }>();
    const payTotals: Record<PaymentMode, number> = { UPI: 0, Cash: 0, Card: 0 };

    ledger.forEach((row) => {
      const bucket = byDate.get(row.date) || { sales: 0, expense: 0 };
      if (row.type === 'sale') {
        totalSales += row.amount;
        saleCount += 1;
        bucket.sales += row.amount;
        payTotals[row.paymentMode] = (payTotals[row.paymentMode] || 0) + row.amount;
      } else {
        totalExpenses += row.amount;
        bucket.expense += row.amount;
      }
      byDate.set(row.date, bucket);
    });

    const netProfit = totalSales - totalExpenses;
    const marginPct = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;
    const avgBill = saleCount > 0 ? totalSales / saleCount : 0;

    const dailySeries = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([dateStr, vals]) => ({
        dateStr,
        label: dateStr.slice(5), // MM-DD
        sales: vals.sales,
        expense: vals.expense,
      }));

    const paymentSplit: { mode: PaymentMode; amount: number }[] = [
      { mode: 'UPI', amount: payTotals.UPI },
      { mode: 'Cash', amount: payTotals.Cash },
      { mode: 'Card', amount: payTotals.Card },
    ];

    return {
      totalSales,
      totalExpenses,
      netProfit,
      marginPct,
      avgBill,
      saleCount,
      dailySeries,
      paymentSplit,
    };
  }, [ledger]);

  const filteredLedger = useMemo(() => {
    const q = ledgerFilter.trim().toLowerCase();
    const sorted = [...ledger].sort((a, b) => b.date.localeCompare(a.date));
    if (!q) return sorted;
    return sorted.filter(
      (r) =>
        r.item.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.paymentMode.toLowerCase().includes(q)
    );
  }, [ledger, ledgerFilter]);

  const invoiceTotals = useMemo(() => {
    let subTotal = 0;
    let totalTax = 0;
    invoice.items.forEach((it) => {
      const base = Math.max(0, it.qty) * Math.max(0, it.rate);
      subTotal += base;
      totalTax += (base * Math.max(0, it.gstPct)) / 100;
    });
    const grandTotal = Math.max(0, subTotal + totalTax - Math.max(0, invoice.discountAmount || 0));
    return { subTotal, totalTax, grandTotal };
  }, [invoice]);

  const gstCalcResult = useMemo(() => {
    const amt = Math.max(0, Number(gstBase) || 0);
    if (gstInclusive) {
      const base = amt / (1 + gstRate / 100);
      const gst = amt - base;
      return { base, gst, total: amt };
    }
    const gst = (amt * gstRate) / 100;
    return { base: amt, gst, total: amt + gst };
  }, [gstBase, gstRate, gstInclusive]);

  const marginCalcResult = useMemo(() => {
    const cp = Math.max(0, Number(costPrice) || 0);
    const sp = Math.max(0, Number(sellPriceCalc) || 0);
    const profit = sp - cp;
    const margin = sp > 0 ? (profit / sp) * 100 : 0;
    const markup = cp > 0 ? (profit / cp) * 100 : 0;
    return { profit, margin, markup };
  }, [costPrice, sellPriceCalc]);

  const emiResult = useMemo(() => {
    const P = Math.max(0, Number(loanAmt) || 0);
    const r = Math.max(0, Number(loanRate) || 0) / 12 / 100;
    const n = Math.max(1, Math.round(Number(loanMonths) || 12));
    if (r === 0) {
      return { emi: P / n, totalPayable: P, totalInterest: 0 };
    }
    const factor = Math.pow(1 + r, n);
    const emi = (P * r * factor) / (factor - 1);
    const totalPayable = emi * n;
    return { emi, totalPayable, totalInterest: totalPayable - P };
  }, [loanAmt, loanRate, loanMonths]);

  if (!isOpen) return null;

  // Handlers
  const handleAddTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(txAmount);
    if (!txItem.trim() || !Number.isFinite(numAmt) || numAmt <= 0) {
      setErrorMsg(
        pickText(lang, {
          en: 'Enter item description and a valid ₹ amount.',
          hi: 'आइटम का नाम और सही ₹ राशि दर्ज करें।',
          bn: 'পণ্যের নাম ও সঠিক ₹ পরিমাণ লিখুন।',
        })
      );
      return;
    }
    setErrorMsg(null);
    setLedger((prev) => [
      {
        id: `tx-${Date.now()}`,
        date: txDate || todayIso(),
        type: txType,
        item: txItem.trim(),
        category: txCat.trim() || 'General',
        qty: Math.max(1, txQty),
        amount: numAmt,
        paymentMode: txPay,
      },
      ...prev,
    ]);
    setTxItem('');
    setTxAmount('');
    setStatusMsg(
      pickText(lang, {
        en: 'Entry added to shop ledger.',
        hi: 'एंट्री शॉप लेज़र में जुड़ गई।',
        bn: 'নতুন হিসাব লেজারে যোগ হয়েছে।',
      })
    );
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCsvTransactions(text);
      if (rows.length === 0) {
        setErrorMsg(
          pickText(lang, {
            en: 'No valid rows found. CSV columns: Date, Type, Item, Category, Qty, Amount, PaymentMode.',
            hi: 'कोई मान्य डेटा नहीं मिला। CSV कॉलम: Date, Type, Item, Category, Qty, Amount, PaymentMode.',
            bn: 'সঠিক CSV ফরম্যাট পাওয়া যায়নি (Date, Type, Item, Category, Qty, Amount, PaymentMode)।',
          })
        );
      } else {
        setLedger((prev) => [...rows, ...prev]);
        setErrorMsg(null);
        setStatusMsg(`Imported ${rows.length} ledger rows from CSV.`);
      }
    } catch {
      setErrorMsg('Could not read CSV file.');
    }
    e.target.value = '';
  };

  const handleSendAnalyticsToCanvas = async () => {
    setBusyExport(true);
    try {
      const url = await renderAnalyticsBoardDataUrl({
        shopTitle,
        totalSales: analytics.totalSales,
        totalExpenses: analytics.totalExpenses,
        netProfit: analytics.netProfit,
        marginPct: analytics.marginPct,
        orderCount: analytics.saleCount,
        dailySeries: analytics.dailySeries,
        paymentSplit: analytics.paymentSplit,
      });
      onAddToCanvas(url, `${shopTitle} Analytics Board`);
      onClose();
    } finally {
      setBusyExport(false);
    }
  };

  const handleDownloadAnalyticsPdf = async () => {
    setBusyExport(true);
    try {
      const url = await renderAnalyticsBoardDataUrl({
        shopTitle,
        totalSales: analytics.totalSales,
        totalExpenses: analytics.totalExpenses,
        netProfit: analytics.netProfit,
        marginPct: analytics.marginPct,
        orderCount: analytics.saleCount,
        dailySeries: analytics.dailySeries,
        paymentSplit: analytics.paymentSplit,
      });
      await downloadAnalyticsBoardPdf(url, shopTitle);
      setStatusMsg('Official Shop Analytics PDF downloaded!');
    } finally {
      setBusyExport(false);
    }
  };

  const handleAddInventoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInv.name.trim()) return;
    setInventory((prev) => [
      {
        id: `inv-${Date.now()}`,
        name: newInv.name.trim(),
        sku: newInv.sku.trim() || `SKU-${Math.floor(100 + Math.random() * 899)}`,
        category: 'Store',
        stock: Math.max(0, newInv.stock),
        reorderLevel: Math.max(0, newInv.reorderLevel),
        buyPrice: Math.max(0, newInv.buyPrice),
        sellPrice: Math.max(0, newInv.sellPrice),
      },
      ...prev,
    ]);
    setNewInv({ name: '', sku: '', stock: 10, reorderLevel: 5, buyPrice: 100, sellPrice: 150 });
  };

  const handleAddKhataEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKhata.customerName.trim()) return;
    setKhata((prev) => [
      {
        id: `kh-${Date.now()}`,
        customerName: newKhata.customerName.trim(),
        phone: newKhata.phone.trim(),
        note: newKhata.note.trim() || 'Shop credit entry',
        givenAmount: Math.max(0, Number(newKhata.givenAmount) || 0),
        receivedAmount: Math.max(0, Number(newKhata.receivedAmount) || 0),
        updatedAt: todayIso(),
      },
      ...prev,
    ]);
    setNewKhata({ customerName: '', phone: '', note: '', givenAmount: '', receivedAmount: '' });
  };

  const maxChartVal = Math.max(
    100,
    ...analytics.dailySeries.map((d) => Math.max(d.sales, d.expense))
  );
  const totalPaySum = Math.max(
    1,
    analytics.paymentSplit.reduce((acc, p) => acc + p.amount, 0)
  );
  const upiPct = Math.round((analytics.paymentSplit[0].amount / totalPaySum) * 100);
  const cashPct = Math.round((analytics.paymentSplit[1].amount / totalPaySum) * 100);
  const cardPct = Math.max(0, 100 - upiPct - cashPct);

  const totalInventoryValue = inventory.reduce((acc, i) => acc + i.stock * i.buyPrice, 0);
  const lowStockCount = inventory.filter((i) => i.stock <= i.reorderLevel).length;
  const totalKhataDue = khata.reduce(
    (acc, k) => acc + Math.max(0, k.givenAmount - k.receivedAmount),
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/90 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-emerald-500 flex items-center justify-center text-slate-950 shadow-md shadow-amber-500/20 shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2 truncate">
                <span>
                  {pickText(lang, {
                    en: 'MPR Business & Shop Office Suite',
                    hi: 'एमपीआर बिज़नेस व शॉप ऑफिस सूट',
                    bn: 'এম্পিয়ার বিজনেস ও শপ অফিস স্যুট',
                  })}
                </span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  OFFICIAL SHOP TOOLS
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {pickText(lang, {
                  en: 'Shop Analytics Board · GST Invoice Maker · Stock & Khata · Office Calculators',
                  hi: 'शॉप डेटा बोर्ड · GST बिल मेकर · स्टॉक व खाता · ऑफिस कैलकुलेटर',
                  bn: 'শপ ডেটা অ্যানালিটিক্স বোর্ড · GST বিল · স্টক ও খাতা · অফিস ক্যালকুলেটর',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-2 bg-slate-950 border-b border-slate-800 shrink-0">
          {[
            {
              id: 'analytics' as SuiteTab,
              icon: BarChart3,
              label: { en: 'Shop Data Board', hi: 'शॉप डेटा बोर्ड', bn: 'শপ ডেটা বোর্ড' },
            },
            {
              id: 'invoice' as SuiteTab,
              icon: ReceiptIndianRupee,
              label: { en: 'GST Invoice & Quote', hi: 'GST बिल व कोटेशन', bn: 'GST বিল ও কোটেশন' },
            },
            {
              id: 'inventory' as SuiteTab,
              icon: Package,
              label: { en: 'Stock & Khata', hi: 'स्टॉक व खाता', bn: 'স্টক ও খাতা' },
            },
            {
              id: 'calculators' as SuiteTab,
              icon: Calculator,
              label: { en: 'Calculators & Tag', hi: 'कैलकुलेटर व टैग', bn: 'ক্যালকুলেটর ও ট্যাগ' },
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setErrorMsg(null);
                  setStatusMsg(null);
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{pickText(lang, tab.label)}</span>
              </button>
            );
          })}
        </div>

        <input
          ref={csvInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleImportCsv}
          className="hidden"
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: SHOP DATA ANALYSIS BOARD */}
          {activeTab === 'analytics' && (
            <div className="space-y-5">
              {/* Top Shop Bar + Quick Report Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <span className="text-xs font-bold text-slate-400 shrink-0">
                    {pickText(lang, { en: 'Shop Name:', hi: 'दुकान का नाम:', bn: 'দোকানের নাম:' })}
                  </span>
                  <input
                    type="text"
                    value={shopTitle}
                    onChange={(e) => setShopTitle(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white w-full max-w-xs focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <span>Import CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportTransactionsToCsv(ledger)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-400 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadAnalyticsPdf}
                    disabled={busyExport}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 hover:bg-rose-500/25 text-xs font-bold text-rose-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSendAnalyticsToCanvas}
                    disabled={busyExport}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Add Board to Canvas</span>
                  </button>
                </div>
              </div>

              {/* 4 Live KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/30">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase flex items-center justify-between">
                    <span>{pickText(lang, { en: 'Total Sales', hi: 'कुल बिक्री', bn: 'মোট বিক্রি' })}</span>
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-white mt-1.5 font-mono">
                    {formatInr(analytics.totalSales)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{analytics.saleCount} orders recorded</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950 border border-rose-500/30">
                  <div className="text-[11px] font-bold text-rose-400 uppercase">
                    {pickText(lang, { en: 'Total Expenses', hi: 'कुल खर्च', bn: 'মোট খরচ' })}
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-white mt-1.5 font-mono">
                    {formatInr(analytics.totalExpenses)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Stock & shop overheads</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/30">
                  <div className="text-[11px] font-bold text-amber-400 uppercase flex items-center justify-between">
                    <span>{pickText(lang, { en: 'Net Profit', hi: 'शुद्ध लाभ', bn: 'নিট লাভ' })}</span>
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div
                    className={`text-xl sm:text-2xl font-black mt-1.5 font-mono ${
                      analytics.netProfit >= 0 ? 'text-amber-300' : 'text-rose-400'
                    }`}
                  >
                    {formatInr(analytics.netProfit)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Profit margin: {analytics.marginPct.toFixed(1)}%
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950 border border-sky-500/30">
                  <div className="text-[11px] font-bold text-sky-400 uppercase">
                    {pickText(lang, { en: 'Avg Bill Value', hi: 'औसत बिल', bn: 'গড় বিল' })}
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-white mt-1.5 font-mono">
                    {formatInr(analytics.avgBill)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    UPI share: {upiPct}% of revenue
                  </div>
                </div>
              </div>

              {/* Charts Row: Revenue vs Expense SVG Bar Chart + Payment Mode Donut */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      {pickText(lang, {
                        en: 'Daily Sales vs Expense Trend',
                        hi: 'दैनिक बिक्री बनाम खर्च',
                        bn: 'দৈনিক বিক্রি ও খরচের চার্ট',
                      })}
                    </h3>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="flex items-center gap-1 text-emerald-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" /> Sales
                      </span>
                      <span className="flex items-center gap-1 text-rose-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-rose-400 inline-block" /> Expense
                      </span>
                    </div>
                  </div>

                  {analytics.dailySeries.length === 0 ? (
                    <div className="h-44 flex items-center justify-center text-xs text-slate-500">
                      Add transactions below to plot daily revenue & expenses.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <svg viewBox="0 0 640 200" className="w-full h-48 overflow-visible">
                        {[0.25, 0.5, 0.75, 1].map((r, i) => {
                          const y = 165 - r * 140;
                          return (
                            <g key={i}>
                              <line x1={38} y1={y} x2={630} y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                              <text x={32} y={y + 4} textAnchor="end" fill="#64748b" fontSize="10">
                                {Math.round((maxChartVal * r) / 100) * 100}
                              </text>
                            </g>
                          );
                        })}

                        {analytics.dailySeries.map((d, idx) => {
                          const slotW = 580 / Math.max(1, analytics.dailySeries.length);
                          const x0 = 52 + idx * slotW;
                          const sH = Math.max(3, (d.sales / maxChartVal) * 140);
                          const eH = Math.max(3, (d.expense / maxChartVal) * 140);
                          const isHover = hoveredDay === d.dateStr;

                          return (
                            <g
                              key={d.dateStr}
                              onMouseEnter={() => setHoveredDay(d.dateStr)}
                              onMouseLeave={() => setHoveredDay(null)}
                              className="cursor-pointer"
                            >
                              <rect
                                x={x0}
                                y={165 - sH}
                                width={Math.min(26, slotW * 0.34)}
                                height={sH}
                                rx={4}
                                fill={isHover ? '#34d399' : '#10b981'}
                              />
                              <rect
                                x={x0 + Math.min(28, slotW * 0.36)}
                                y={165 - eH}
                                width={Math.min(26, slotW * 0.34)}
                                height={eH}
                                rx={4}
                                fill={isHover ? '#fda4af' : '#fb7185'}
                              />
                              <text
                                x={x0 + Math.min(26, slotW * 0.34)}
                                y={185}
                                textAnchor="middle"
                                fill="#94a3b8"
                                fontSize="11"
                              >
                                {d.label}
                              </text>
                              {isHover && (
                                <text
                                  x={x0 + 24}
                                  y={Math.max(14, 155 - Math.max(sH, eH))}
                                  textAnchor="middle"
                                  fill="#fbbf24"
                                  fontSize="11"
                                  fontWeight="bold"
                                >
                                  +{formatInr(d.sales)} / -{formatInr(d.expense)}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  )}
                </div>

                {/* Payment Mode Donut Breakdown */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-3">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    {pickText(lang, {
                      en: 'Payment Mode Split',
                      hi: 'पेमेंट माध्यम विभाजन',
                      bn: 'পেমেন্ট মাধ্যম অনুযায়ী বিক্রি',
                    })}
                  </h3>

                  <div className="flex items-center justify-center py-1">
                    <svg viewBox="0 0 120 120" className="w-32 h-32">
                      <circle cx="60" cy="60" r="44" fill="none" stroke="#1e293b" strokeWidth="14" />
                      {/* UPI Arc */}
                      <circle
                        cx="60"
                        cy="60"
                        r="44"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="14"
                        strokeDasharray={`${(upiPct / 100) * 276.46} 276.46`}
                        transform="rotate(-90 60 60)"
                      />
                      {/* Cash Arc */}
                      <circle
                        cx="60"
                        cy="60"
                        r="44"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="14"
                        strokeDasharray={`${(cashPct / 100) * 276.46} 276.46`}
                        strokeDashoffset={-((upiPct / 100) * 276.46)}
                        transform="rotate(-90 60 60)"
                      />
                      {/* Card Arc */}
                      <circle
                        cx="60"
                        cy="60"
                        r="44"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="14"
                        strokeDasharray={`${(cardPct / 100) * 276.46} 276.46`}
                        strokeDashoffset={-(((upiPct + cashPct) / 100) * 276.46)}
                        transform="rotate(-90 60 60)"
                      />
                      <text x="60" y="57" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="bold">
                        {upiPct}%
                      </text>
                      <text x="60" y="72" textAnchor="middle" fill="#94a3b8" fontSize="9">
                        UPI Share
                      </text>
                    </svg>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    {[
                      { mode: 'UPI' as PaymentMode, color: 'bg-amber-400', pct: upiPct },
                      { mode: 'Cash' as PaymentMode, color: 'bg-emerald-400', pct: cashPct },
                      { mode: 'Card' as PaymentMode, color: 'bg-sky-400', pct: cardPct },
                    ].map((row, i) => (
                      <div key={row.mode} className="flex items-center justify-between text-slate-300">
                        <span className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${row.color}`} />
                          <span>{row.mode} ({row.pct}%)</span>
                        </span>
                        <span className="font-mono font-bold text-white">
                          {formatInr(analytics.paymentSplit[i].amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Add New Transaction Form */}
              <form
                onSubmit={handleAddTransaction}
                className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3"
              >
                <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  {pickText(lang, {
                    en: 'Record New Sale or Expense',
                    hi: 'नई बिक्री या खर्च जोड़ें',
                    bn: 'নতুন বিক্রি বা খরচ যোগ করুন',
                  })}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as 'sale' | 'expense')}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    <option value="sale">Sale (+)</option>
                    <option value="expense">Expense (-)</option>
                  </select>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="Item / Description *"
                    value={txItem}
                    onChange={(e) => setTxItem(e.target.value)}
                    className="sm:col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={txQty}
                    onChange={(e) => setTxQty(Math.max(1, Number(e.target.value) || 1))}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Total ₹ *"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                  <div className="flex gap-1.5 col-span-2 sm:col-span-1">
                    <select
                      value={txPay}
                      onChange={(e) => setTxPay(e.target.value as PaymentMode)}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-2 py-2 text-xs text-white"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Ledger History Table */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Filter ledger items, category, or UPI/Cash..."
                    value={ledgerFilter}
                    onChange={(e) => setLedgerFilter(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white w-full sm:w-72"
                  />
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setLedger(buildStarterLedger())}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    >
                      Load Sample Ledger
                    </button>
                    <button
                      type="button"
                      onClick={() => setLedger([])}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-left text-xs">
                    <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Item</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2 pr-3">Mode</th>
                        <th className="py-2 pr-3 text-right">Amount</th>
                        <th className="py-2 text-right">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredLedger.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-900/60">
                          <td className="py-2 pr-3 font-mono text-slate-400 whitespace-nowrap">{r.date}</td>
                          <td className="py-2 pr-3 text-white font-medium">{r.item} <span className="text-slate-500">×{r.qty}</span></td>
                          <td className="py-2 pr-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                r.type === 'sale'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {r.type === 'sale' ? 'SALE' : 'EXPENSE'}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-slate-300">{r.paymentMode}</td>
                          <td
                            className={`py-2 pr-3 text-right font-mono font-bold ${
                              r.type === 'sale' ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {r.type === 'sale' ? '+' : '-'}
                            {formatInr(r.amount)}
                          </td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => setLedger((prev) => prev.filter((x) => x.id !== r.id))}
                              className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredLedger.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-500">
                            No transactions recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: OFFICIAL GST INVOICE & QUOTATION MAKER */}
          {activeTab === 'invoice' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Shop Details */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase">Seller / Shop Info</span>
                    <select
                      value={invoice.docType}
                      onChange={(e) =>
                        setInvoice((d) => ({
                          ...d,
                          docType: e.target.value as InvoiceDraft['docType'],
                        }))
                      }
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-amber-300"
                    >
                      <option value="TAX INVOICE">TAX INVOICE</option>
                      <option value="QUOTATION">QUOTATION</option>
                      <option value="ESTIMATE">ESTIMATE BILL</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      placeholder="Shop / Business Name"
                      value={invoice.shopName}
                      onChange={(e) => setInvoice((d) => ({ ...d, shopName: e.target.value }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      placeholder="GSTIN (Optional)"
                      value={invoice.shopGstin}
                      onChange={(e) => setInvoice((d) => ({ ...d, shopGstin: e.target.value.toUpperCase() }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                    <input
                      type="text"
                      placeholder="Shop Phone"
                      value={invoice.shopPhone}
                      onChange={(e) => setInvoice((d) => ({ ...d, shopPhone: e.target.value }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      placeholder="UPI ID for Bill QR (e.g. shop@okicici)"
                      value={invoice.upiId}
                      onChange={(e) => setInvoice((d) => ({ ...d, upiId: e.target.value }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Shop Address"
                    value={invoice.shopAddress}
                    onChange={(e) => setInvoice((d) => ({ ...d, shopAddress: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                {/* Customer & Bill Info */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase">Customer & Tax Mode</span>
                    <div className="flex gap-1">
                      {(['cgst_sgst', 'igst'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setInvoice((d) => ({ ...d, taxMode: m }))}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            invoice.taxMode === m
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-900 text-slate-400 border border-slate-800'
                          }`}
                        >
                          {m === 'cgst_sgst' ? 'CGST + SGST' : 'IGST'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      placeholder="Invoice No (INV-001)"
                      value={invoice.invoiceNo}
                      onChange={(e) => setInvoice((d) => ({ ...d, invoiceNo: e.target.value }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                    <input
                      type="date"
                      value={invoice.date}
                      onChange={(e) => setInvoice((d) => ({ ...d, date: e.target.value }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      placeholder="Customer Name"
                      value={invoice.customerName}
                      onChange={(e) => setInvoice((d) => ({ ...d, customerName: e.target.value }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      placeholder="Customer Phone"
                      value={invoice.customerPhone}
                      onChange={(e) => setInvoice((d) => ({ ...d, customerPhone: e.target.value }))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Line Items */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase">Invoice Items</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInvoice((d) => ({
                        ...d,
                        items: [
                          ...d.items,
                          { id: `li-${Date.now()}`, name: '', hsn: '', qty: 1, rate: 0, gstPct: 18 },
                        ],
                      }))
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {invoice.items.map((item, idx) => (
                    <div key={item.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                      <input
                        type="text"
                        placeholder={`Item #${idx + 1} name`}
                        value={item.name}
                        onChange={(e) =>
                          setInvoice((d) => ({
                            ...d,
                            items: d.items.map((x) => (x.id === item.id ? { ...x, name: e.target.value } : x)),
                          }))
                        }
                        className="col-span-12 sm:col-span-4 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                      />
                      <input
                        type="text"
                        placeholder="HSN"
                        value={item.hsn}
                        onChange={(e) =>
                          setInvoice((d) => ({
                            ...d,
                            items: d.items.map((x) => (x.id === item.id ? { ...x, hsn: e.target.value } : x)),
                          }))
                        }
                        className="col-span-3 sm:col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-mono"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Qty"
                        value={item.qty}
                        onChange={(e) =>
                          setInvoice((d) => ({
                            ...d,
                            items: d.items.map((x) =>
                              x.id === item.id ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x
                            ),
                          }))
                        }
                        className="col-span-3 sm:col-span-1 bg-slate-900 border border-slate-700 rounded-xl px-2 py-2 text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Rate ₹"
                        value={item.rate}
                        onChange={(e) =>
                          setInvoice((d) => ({
                            ...d,
                            items: d.items.map((x) =>
                              x.id === item.id ? { ...x, rate: Math.max(0, Number(e.target.value) || 0) } : x
                            ),
                          }))
                        }
                        className="col-span-3 sm:col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2 py-2 text-white"
                      />
                      <select
                        value={item.gstPct}
                        onChange={(e) =>
                          setInvoice((d) => ({
                            ...d,
                            items: d.items.map((x) =>
                              x.id === item.id ? { ...x, gstPct: Number(e.target.value) } : x
                            ),
                          }))
                        }
                        className="col-span-2 sm:col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2 py-2 text-white"
                      >
                        {[0, 3, 5, 12, 18, 28].map((g) => (
                          <option key={g} value={g}>
                            GST {g}%
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setInvoice((d) => ({
                            ...d,
                            items: d.items.length > 1 ? d.items.filter((x) => x.id !== item.id) : d.items,
                          }))
                        }
                        className="col-span-1 p-2 text-slate-500 hover:text-rose-400 flex justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Live Tax Totals & Download */}
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <span className="text-slate-400">Subtotal: </span>
                      <span className="font-mono font-bold text-white">{formatInr(invoiceTotals.subTotal)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">
                        {invoice.taxMode === 'cgst_sgst' ? 'CGST+SGST: ' : 'IGST: '}
                      </span>
                      <span className="font-mono font-bold text-sky-300">{formatInr(invoiceTotals.totalTax)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">Discount ₹:</span>
                      <input
                        type="number"
                        min={0}
                        value={invoice.discountAmount}
                        onChange={(e) =>
                          setInvoice((d) => ({ ...d, discountAmount: Math.max(0, Number(e.target.value) || 0) }))
                        }
                        className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white font-mono"
                      />
                    </div>
                    <div className="text-sm font-black text-amber-400 font-mono">
                      Grand Total: {formatInr(invoiceTotals.grandTotal)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setBusyExport(true);
                        try {
                          const url = await renderGstInvoiceDataUrl(invoice);
                          onAddToCanvas(url, `Invoice ${invoice.invoiceNo}`);
                          onClose();
                        } finally {
                          setBusyExport(false);
                        }
                      }}
                      disabled={busyExport}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-amber-400" />
                      <span>Add to Canvas</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setBusyExport(true);
                        try {
                          await downloadGstInvoicePdf(invoice);
                          setStatusMsg(`Official A4 PDF (${invoice.invoiceNo}) downloaded!`);
                        } finally {
                          setBusyExport(false);
                        }
                      }}
                      disabled={busyExport}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download A4 PDF Bill</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INVENTORY STOCK & CUSTOMER KHATA BOOK */}
          {activeTab === 'inventory' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Product Stock & Low-Stock Alerts */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-amber-400 uppercase flex items-center gap-1.5">
                      <Package className="w-4 h-4" />
                      <span>Product Stock & Low-Stock Alerts</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Stock Value: <strong className="text-white">{formatInr(totalInventoryValue)}</strong> ·{' '}
                      <span className={lowStockCount > 0 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                        {lowStockCount} Low Stock
                      </span>
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddInventoryItem} className="grid grid-cols-6 gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="Product Name *"
                    value={newInv.name}
                    onChange={(e) => setNewInv((p) => ({ ...p, name: e.target.value }))}
                    className="col-span-4 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <input
                    type="text"
                    placeholder="SKU"
                    value={newInv.sku}
                    onChange={(e) => setNewInv((p) => ({ ...p, sku: e.target.value }))}
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Stock"
                    value={newInv.stock}
                    onChange={(e) => setNewInv((p) => ({ ...p, stock: Number(e.target.value) || 0 }))}
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Buy ₹"
                    value={newInv.buyPrice}
                    onChange={(e) => setNewInv((p) => ({ ...p, buyPrice: Number(e.target.value) || 0 }))}
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="col-span-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </form>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {inventory.map((item) => {
                    const isLow = item.stock <= item.reorderLevel;
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isLow ? 'bg-rose-500/10 border-rose-500/40' : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                            <span>{item.name}</span>
                            {isLow && <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {item.sku} · Buy {formatInr(item.buyPrice)} · Sell {formatInr(item.sellPrice)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setInventory((prev) =>
                                prev.map((x) => (x.id === item.id ? { ...x, stock: Math.max(0, x.stock - 1) } : x))
                              )
                            }
                            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <span className={`w-9 text-center font-mono text-xs font-bold ${isLow ? 'text-rose-300' : 'text-emerald-300'}`}>
                            {item.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setInventory((prev) =>
                                prev.map((x) => (x.id === item.id ? { ...x, stock: x.stock + 1 } : x))
                              )
                            }
                            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => setInventory((prev) => prev.filter((x) => x.id !== item.id))}
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Customer Udhar / Khata Tracker */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-emerald-400 uppercase flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" />
                      <span>Customer Udhar / Khata Book</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Total Receivable Due:{' '}
                      <strong className="text-amber-300 font-mono">{formatInr(totalKhataDue)}</strong>
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddKhataEntry} className="grid grid-cols-6 gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="Customer Name *"
                    value={newKhata.customerName}
                    onChange={(e) => setNewKhata((p) => ({ ...p, customerName: e.target.value }))}
                    className="col-span-4 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <input
                    type="text"
                    placeholder="Phone"
                    value={newKhata.phone}
                    onChange={(e) => setNewKhata((p) => ({ ...p, phone: e.target.value }))}
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Given ₹"
                    value={newKhata.givenAmount}
                    onChange={(e) => setNewKhata((p) => ({ ...p, givenAmount: e.target.value }))}
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Paid ₹"
                    value={newKhata.receivedAmount}
                    onChange={(e) => setNewKhata((p) => ({ ...p, receivedAmount: e.target.value }))}
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="col-span-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save Khata</span>
                  </button>
                </form>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {khata.map((k) => {
                    const due = Math.max(0, k.givenAmount - k.receivedAmount);
                    return (
                      <div
                        key={k.id}
                        className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {k.customerName} {k.phone && <span className="text-slate-400 font-normal">· {k.phone}</span>}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Given {formatInr(k.givenAmount)} · Paid {formatInr(k.receivedAmount)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {due > 0 ? (
                            <>
                              <span className="text-xs font-mono font-bold text-amber-300">
                                Due {formatInr(due)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setKhata((prev) =>
                                    prev.map((x) =>
                                      x.id === k.id
                                        ? { ...x, receivedAmount: x.givenAmount, updatedAt: todayIso() }
                                        : x
                                    )
                                  )
                                }
                                className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold cursor-pointer"
                              >
                                Settle
                              </button>
                            </>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Settled
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setKhata((prev) => prev.filter((x) => x.id !== k.id))}
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: OFFICE CALCULATORS & PRICE TAG MAKER */}
          {activeTab === 'calculators' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* GST + Margin + EMI Calculators */}
              <div className="space-y-4">
                {/* GST Calculator */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase">GST Calculator (India)</span>
                    <button
                      type="button"
                      onClick={() => setGstInclusive((v) => !v)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-sky-300 cursor-pointer"
                    >
                      {gstInclusive ? 'GST Inclusive' : 'GST Exclusive'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="number"
                      value={gstBase}
                      onChange={(e) => setGstBase(e.target.value)}
                      placeholder="Amount ₹"
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                    <div className="flex gap-1">
                      {[5, 12, 18, 28].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setGstRate(r)}
                          className={`flex-1 rounded-xl text-xs font-bold cursor-pointer ${
                            gstRate === r
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-900 border border-slate-700 text-slate-300'
                          }`}
                        >
                          {r}%
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center bg-slate-900 rounded-xl p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] text-slate-400">Net Price</div>
                      <div className="font-mono font-bold text-white">{formatInr(gstCalcResult.base)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">GST ({gstRate}%)</div>
                      <div className="font-mono font-bold text-sky-300">{formatInr(gstCalcResult.gst)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Total Bill</div>
                      <div className="font-mono font-bold text-emerald-300">{formatInr(gstCalcResult.total)}</div>
                    </div>
                  </div>
                </div>

                {/* Profit Margin & Business Loan EMI */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                    <div className="text-xs font-bold text-emerald-400 uppercase">Profit Margin</div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <input
                        type="number"
                        value={costPrice}
                        onChange={(e) => setCostPrice(e.target.value)}
                        placeholder="Cost ₹"
                        className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-mono"
                      />
                      <input
                        type="number"
                        value={sellPriceCalc}
                        onChange={(e) => setSellPriceCalc(e.target.value)}
                        placeholder="Sell ₹"
                        className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-mono"
                      />
                    </div>
                    <div className="text-xs bg-slate-900 p-2.5 rounded-xl space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Profit:</span>
                        <span className="font-mono font-bold text-emerald-300">{formatInr(marginCalcResult.profit)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Margin / Markup:</span>
                        <span className="font-mono font-bold text-amber-300">
                          {marginCalcResult.margin.toFixed(1)}% / {marginCalcResult.markup.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                    <div className="text-xs font-bold text-sky-400 uppercase">Shop Loan / EMI</div>
                    <div className="grid grid-cols-3 gap-1.5 text-xs">
                      <input
                        type="number"
                        value={loanAmt}
                        onChange={(e) => setLoanAmt(e.target.value)}
                        placeholder="Loan"
                        className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-white font-mono"
                      />
                      <input
                        type="number"
                        step="0.1"
                        value={loanRate}
                        onChange={(e) => setLoanRate(e.target.value)}
                        placeholder="%"
                        className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-white font-mono"
                      />
                      <input
                        type="number"
                        value={loanMonths}
                        onChange={(e) => setLoanMonths(e.target.value)}
                        placeholder="Mo"
                        className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-white font-mono"
                      />
                    </div>
                    <div className="text-xs bg-slate-900 p-2.5 rounded-xl space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Monthly EMI:</span>
                        <span className="font-mono font-bold text-sky-300">{formatInr(Math.round(emiResult.emi))}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Total Interest:</span>
                        <span className="font-mono font-bold text-rose-300">{formatInr(Math.round(emiResult.totalInterest))}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Shop Shelf Price Tag Creator */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="text-xs font-bold text-amber-400 uppercase flex items-center gap-1.5">
                    <Tag className="w-4 h-4" />
                    <span>Printable Shop Shelf Price Tag Maker</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      value={tagProduct}
                      onChange={(e) => setTagProduct(e.target.value)}
                      placeholder="Product Name"
                      className="col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                    <input
                      type="number"
                      value={tagMrp}
                      onChange={(e) => setTagMrp(e.target.value)}
                      placeholder="MRP ₹"
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                    <input
                      type="number"
                      value={tagOffer}
                      onChange={(e) => setTagOffer(e.target.value)}
                      placeholder="Offer ₹"
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                    <input
                      type="text"
                      value={tagUnit}
                      onChange={(e) => setTagUnit(e.target.value)}
                      placeholder="Unit (1 kg / 1 pc)"
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      value={tagSku}
                      onChange={(e) => setTagSku(e.target.value)}
                      placeholder="SKU Code"
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                  </div>
                </div>

                {/* Live Mini Price Tag Preview */}
                <div className="rounded-xl overflow-hidden border-2 border-slate-700 bg-white text-slate-950">
                  <div className="bg-red-700 text-yellow-300 px-3 py-1.5 flex items-center justify-between text-[11px] font-black">
                    <span>{shopTitle.toUpperCase()}</span>
                    {Number(tagMrp) > Number(tagOffer) && (
                      <span className="bg-yellow-200 text-red-900 px-1.5 py-0.5 rounded">
                        SAVE {Math.round(((Number(tagMrp) - Number(tagOffer)) / Math.max(1, Number(tagMrp))) * 100)}%
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex items-end justify-between">
                    <div>
                      <div className="font-extrabold text-sm">{tagProduct || 'Product'}</div>
                      <div className="text-[11px] text-slate-600">{tagUnit} · SKU {tagSku}</div>
                      {Number(tagMrp) > Number(tagOffer) && (
                        <div className="text-xs text-slate-500 line-through">MRP {formatInr(Number(tagMrp))}</div>
                      )}
                    </div>
                    <div className="text-2xl font-black text-emerald-700 font-mono">
                      {formatInr(Number(tagOffer) || 0)}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const url = renderShopPriceTagDataUrl({
                        shopName: shopTitle,
                        productName: tagProduct,
                        mrp: Number(tagMrp) || 0,
                        offerPrice: Number(tagOffer) || 0,
                        unit: tagUnit,
                        sku: tagSku,
                      });
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${(tagSku || 'price-tag').toLowerCase()}.png`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }}
                    className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Tag PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const url = renderShopPriceTagDataUrl({
                        shopName: shopTitle,
                        productName: tagProduct,
                        mrp: Number(tagMrp) || 0,
                        offerPrice: Number(tagOffer) || 0,
                        unit: tagUnit,
                        sku: tagSku,
                      });
                      onAddToCanvas(url, `Price Tag: ${tagProduct}`);
                      onClose();
                    }}
                    className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Add Tag to Canvas</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">
              {statusMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
