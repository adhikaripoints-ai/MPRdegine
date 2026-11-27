import type { InvoiceLineItem, PaymentMode } from '../src/types/business';

export type AnalyticsTimeRange = '7d' | '30d' | '90d';

export type InventoryHealthStatus = 'In Stock' | 'Low Stock' | 'Critical';

export type GstInvoiceStatus = 'Filed' | 'Paid' | 'Pending';

export interface StoreSalesPoint {
  date: string;
  label: string;
  sales: number;
  expenses: number;
  orders: number;
  gstCollected: number;
}

export interface StoreInventoryRecord {
  id: string;
  sku: string;
  name: string;
  category: string;
  stock: number;
  reorderLevel: number;
  unit: string;
  unitPrice: number;
  supplier: string;
  lastRestocked: string;
  status: InventoryHealthStatus;
}

export interface GstInvoiceHistoryItem {
  id: string;
  invoiceNo: string;
  date: string;
  customerName: string;
  customerPhone: string;
  customerGstin: string;
  taxMode: 'cgst_sgst' | 'igst';
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  totalAmount: number;
  paymentMode: PaymentMode | 'NEFT';
  status: GstInvoiceStatus;
  items: InvoiceLineItem[];
}

export interface BusinessAnalyticsSummary {
  grossSales: number;
  totalExpenses: number;
  netTaxableSales: number;
  totalGstCollected: number;
  netProfit: number;
  orderCount: number;
  avgOrderValue: number;
  lowStockCount: number;
  criticalStockCount: number;
  salesGrowthPct: number;
}

export interface BusinessAnalyticsResponse {
  range: AnalyticsTimeRange;
  generatedAt: string;
  store: {
    name: string;
    gstin: string;
    location: string;
    phone: string;
    upiId: string;
  };
  summary: BusinessAnalyticsSummary;
  paymentBreakdown: Array<{ mode: PaymentMode; amount: number; sharePct: number }>;
  salesSeries: StoreSalesPoint[];
  inventory: StoreInventoryRecord[];
  gstInvoices: GstInvoiceHistoryItem[];
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortDateLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${Number(parts[2])} ${SHORT_MONTHS[monthIdx]}`;
}

function buildSalesSeries(range: AnalyticsTimeRange): StoreSalesPoint[] {
  if (range === '7d') {
    const raw = [
      { daysAgo: 6, sales: 14200, expenses: 6800, orders: 21 },
      { daysAgo: 5, sales: 16950, expenses: 7400, orders: 26 },
      { daysAgo: 4, sales: 13400, expenses: 5900, orders: 19 },
      { daysAgo: 3, sales: 21800, expenses: 9200, orders: 34 },
      { daysAgo: 2, sales: 19600, expenses: 8100, orders: 29 },
      { daysAgo: 1, sales: 24900, expenses: 10300, orders: 38 },
      { daysAgo: 0, sales: 27450, expenses: 11200, orders: 42 },
    ];
    return raw.map((r) => {
      const date = isoDaysAgo(r.daysAgo);
      return {
        date,
        label: shortDateLabel(date),
        sales: r.sales,
        expenses: r.expenses,
        orders: r.orders,
        gstCollected: Math.round(r.sales * 0.112),
      };
    });
  }

  if (range === '30d') {
    // 10 rolling 3-day buckets across 30 days
    const buckets = [
      { daysAgo: 27, label: 'Wk 1A', sales: 42800, expenses: 19500, orders: 64 },
      { daysAgo: 24, label: 'Wk 1B', sales: 47200, expenses: 21400, orders: 71 },
      { daysAgo: 21, label: 'Wk 2A', sales: 51900, expenses: 23800, orders: 78 },
      { daysAgo: 18, label: 'Wk 2B', sales: 46100, expenses: 20100, orders: 68 },
      { daysAgo: 15, label: 'Wk 3A', sales: 58400, expenses: 25600, orders: 86 },
      { daysAgo: 12, label: 'Wk 3B', sales: 61200, expenses: 27200, orders: 91 },
      { daysAgo: 9, label: 'Wk 4A', sales: 54800, expenses: 24100, orders: 82 },
      { daysAgo: 6, label: 'Wk 4B', sales: 66900, expenses: 28900, orders: 98 },
      { daysAgo: 3, label: 'Wk 5A', sales: 71400, expenses: 30400, orders: 104 },
      { daysAgo: 0, label: 'Current', sales: 76800, expenses: 31800, orders: 113 },
    ];
    return buckets.map((b) => ({
      date: isoDaysAgo(b.daysAgo),
      label: b.label,
      sales: b.sales,
      expenses: b.expenses,
      orders: b.orders,
      gstCollected: Math.round(b.sales * 0.115),
    }));
  }

  // 90d quarterly breakdown (6 bi-weekly periods)
  const qBuckets = [
    { daysAgo: 75, label: 'P1 (1–15)', sales: 218000, expenses: 98000, orders: 312 },
    { daysAgo: 60, label: 'P2 (16–30)', sales: 246500, expenses: 112000, orders: 354 },
    { daysAgo: 45, label: 'P3 (31–45)', sales: 239400, expenses: 105600, orders: 341 },
    { daysAgo: 30, label: 'P4 (46–60)', sales: 284200, expenses: 124000, orders: 406 },
    { daysAgo: 15, label: 'P5 (61–75)', sales: 312800, expenses: 136500, orders: 448 },
    { daysAgo: 0, label: 'P6 (76–90)', sales: 348900, expenses: 149200, orders: 492 },
  ];
  return qBuckets.map((b) => ({
    date: isoDaysAgo(b.daysAgo),
    label: b.label,
    sales: b.sales,
    expenses: b.expenses,
    orders: b.orders,
    gstCollected: Math.round(b.sales * 0.118),
  }));
}

function buildInventory(): StoreInventoryRecord[] {
  const raw: Omit<StoreInventoryRecord, 'status'>[] = [
    {
      id: 'sku-01',
      sku: 'BD-SW-101',
      name: 'Kaju Katli Gift Box (500g)',
      category: 'Sweets & Mithai',
      stock: 46,
      reorderLevel: 15,
      unit: 'boxes',
      unitPrice: 520,
      supplier: 'Haldiram Bulk Supply',
      lastRestocked: isoDaysAgo(2),
    },
    {
      id: 'sku-02',
      sku: 'BD-PK-204',
      name: 'Gold Foil Printed Sweet Box (1kg)',
      category: 'Packaging',
      stock: 18,
      reorderLevel: 50,
      unit: 'pcs',
      unitPrice: 34,
      supplier: 'Shree Pack Print Kolkata',
      lastRestocked: isoDaysAgo(11),
    },
    {
      id: 'sku-03',
      sku: 'BD-DF-309',
      name: 'Premium Roasted Dry Fruit Jar (400g)',
      category: 'Dry Fruits',
      stock: 11,
      reorderLevel: 15,
      unit: 'jars',
      unitPrice: 680,
      supplier: 'Kashmir Agro Traders',
      lastRestocked: isoDaysAgo(6),
    },
    {
      id: 'sku-04',
      sku: 'BD-GR-412',
      name: 'Aged Basmati Festive Pack (5kg)',
      category: 'Grocery',
      stock: 32,
      reorderLevel: 12,
      unit: 'bags',
      unitPrice: 640,
      supplier: 'Punjab Grain Mills',
      lastRestocked: isoDaysAgo(3),
    },
    {
      id: 'sku-05',
      sku: 'BD-HM-508',
      name: 'Corporate Celebration Hamper Deluxe',
      category: 'Festive Hampers',
      stock: 4,
      reorderLevel: 12,
      unit: 'sets',
      unitPrice: 1450,
      supplier: 'In-House Assembly',
      lastRestocked: isoDaysAgo(9),
    },
    {
      id: 'sku-06',
      sku: 'BD-BV-602',
      name: 'Darjeeling First Flush Tea Tin (250g)',
      category: 'Beverages',
      stock: 27,
      reorderLevel: 10,
      unit: 'tins',
      unitPrice: 410,
      supplier: 'Siliguri Tea Estate Co.',
      lastRestocked: isoDaysAgo(4),
    },
    {
      id: 'sku-07',
      sku: 'BD-PK-219',
      name: 'Tamper-Proof Courier Carry Bags',
      category: 'Packaging',
      stock: 9,
      reorderLevel: 30,
      unit: 'packs',
      unitPrice: 125,
      supplier: 'Metro Poly Pack',
      lastRestocked: isoDaysAgo(14),
    },
  ];

  return raw.map((item) => {
    let status: InventoryHealthStatus = 'In Stock';
    if (item.stock <= Math.max(3, Math.floor(item.reorderLevel * 0.4))) {
      status = 'Critical';
    } else if (item.stock <= item.reorderLevel) {
      status = 'Low Stock';
    }
    return { ...item, status };
  });
}

function buildGstInvoices(): GstInvoiceHistoryItem[] {
  const templates: Array<{
    id: string;
    invoiceNo: string;
    daysAgo: number;
    customerName: string;
    customerPhone: string;
    customerGstin: string;
    taxMode: 'cgst_sgst' | 'igst';
    paymentMode: PaymentMode | 'NEFT';
    status: GstInvoiceStatus;
    items: InvoiceLineItem[];
  }> = [
    {
      id: 'inv-801',
      invoiceNo: 'INV-2627-0418',
      daysAgo: 0,
      customerName: 'Sen & Sons Electronics',
      customerPhone: '+91 98301 44120',
      customerGstin: '19AAACS4421K1Z8',
      taxMode: 'cgst_sgst',
      paymentMode: 'UPI',
      status: 'Paid',
      items: [
        { id: 'i1', name: 'Corporate Celebration Hamper Deluxe', hsn: '2106', qty: 10, rate: 1450, gstPct: 12 },
        { id: 'i2', name: 'Darjeeling First Flush Tea Tin', hsn: '0902', qty: 12, rate: 410, gstPct: 5 },
      ],
    },
    {
      id: 'inv-802',
      invoiceNo: 'INV-2627-0417',
      daysAgo: 1,
      customerName: 'Maharaja Banquet Hall',
      customerPhone: '+91 98742 88910',
      customerGstin: '19AABCM9120P1Z3',
      taxMode: 'cgst_sgst',
      paymentMode: 'NEFT',
      status: 'Filed',
      items: [
        { id: 'i3', name: 'Kaju Katli Gift Box (500g)', hsn: '2106', qty: 40, rate: 520, gstPct: 5 },
        { id: 'i4', name: 'Gold Foil Printed Sweet Box (1kg)', hsn: '4819', qty: 120, rate: 34, gstPct: 18 },
      ],
    },
    {
      id: 'inv-803',
      invoiceNo: 'INV-2627-0416',
      daysAgo: 2,
      customerName: 'Patel Retail Hub (Gujarat)',
      customerPhone: '+91 98250 77319',
      customerGstin: '24AAACP6812L1ZX',
      taxMode: 'igst',
      paymentMode: 'NEFT',
      status: 'Pending',
      items: [
        { id: 'i5', name: 'Premium Roasted Dry Fruit Jar', hsn: '0802', qty: 25, rate: 680, gstPct: 12 },
      ],
    },
    {
      id: 'inv-804',
      invoiceNo: 'INV-2627-0415',
      daysAgo: 3,
      customerName: 'Ananya Boutique & Gifts',
      customerPhone: '+91 97480 31509',
      customerGstin: '19AFZPA2190D1Z5',
      taxMode: 'cgst_sgst',
      paymentMode: 'Card',
      status: 'Filed',
      items: [
        { id: 'i6', name: 'Corporate Celebration Hamper Deluxe', hsn: '2106', qty: 6, rate: 1450, gstPct: 12 },
        { id: 'i7', name: 'Aged Basmati Festive Pack (5kg)', hsn: '1006', qty: 8, rate: 640, gstPct: 5 },
      ],
    },
    {
      id: 'inv-805',
      invoiceNo: 'INV-2627-0414',
      daysAgo: 5,
      customerName: 'Walk-in Counter B2C',
      customerPhone: '+91 90071 55210',
      customerGstin: 'Unregistered (B2C)',
      taxMode: 'cgst_sgst',
      paymentMode: 'Cash',
      status: 'Paid',
      items: [
        { id: 'i8', name: 'Kaju Katli Gift Box (500g)', hsn: '2106', qty: 5, rate: 520, gstPct: 5 },
        { id: 'i9', name: 'Premium Roasted Dry Fruit Jar', hsn: '0802', qty: 3, rate: 680, gstPct: 12 },
      ],
    },
    {
      id: 'inv-806',
      invoiceNo: 'INV-2627-0413',
      daysAgo: 8,
      customerName: 'Gupta Hospitality Pvt Ltd',
      customerPhone: '+91 98112 60944',
      customerGstin: '07AAACG3341M1Z2',
      taxMode: 'igst',
      paymentMode: 'NEFT',
      status: 'Filed',
      items: [
        { id: 'i10', name: 'Darjeeling First Flush Tea Tin', hsn: '0902', qty: 45, rate: 410, gstPct: 5 },
        { id: 'i11', name: 'Tamper-Proof Courier Carry Bags', hsn: '3923', qty: 30, rate: 125, gstPct: 18 },
      ],
    },
    {
      id: 'inv-807',
      invoiceNo: 'INV-2627-0412',
      daysAgo: 12,
      customerName: 'Deshmukh Super Bazaar',
      customerPhone: '+91 98204 19833',
      customerGstin: '27AABCD8821N1Z9',
      taxMode: 'igst',
      paymentMode: 'UPI',
      status: 'Pending',
      items: [
        { id: 'i12', name: 'Aged Basmati Festive Pack (5kg)', hsn: '1006', qty: 20, rate: 640, gstPct: 5 },
      ],
    },
  ];

  return templates.map((inv) => {
    let taxableValue = 0;
    let totalGst = 0;
    inv.items.forEach((it) => {
      const base = it.qty * it.rate;
      taxableValue += base;
      totalGst += (base * it.gstPct) / 100;
    });
    const roundedTaxable = Math.round(taxableValue * 100) / 100;
    const roundedGst = Math.round(totalGst * 100) / 100;
    const cgstAmount = inv.taxMode === 'cgst_sgst' ? Math.round((roundedGst / 2) * 100) / 100 : 0;
    const sgstAmount = inv.taxMode === 'cgst_sgst' ? Math.round((roundedGst - cgstAmount) * 100) / 100 : 0;
    const igstAmount = inv.taxMode === 'igst' ? roundedGst : 0;

    return {
      id: inv.id,
      invoiceNo: inv.invoiceNo,
      date: isoDaysAgo(inv.daysAgo),
      customerName: inv.customerName,
      customerPhone: inv.customerPhone,
      customerGstin: inv.customerGstin,
      taxMode: inv.taxMode,
      taxableValue: roundedTaxable,
      cgstAmount,
      sgstAmount,
      igstAmount,
      totalGst: roundedGst,
      totalAmount: Math.round((roundedTaxable + roundedGst) * 100) / 100,
      paymentMode: inv.paymentMode,
      status: inv.status,
      items: inv.items,
    };
  });
}

export function getMockBusinessAnalytics(
  rawRange?: string | null
): BusinessAnalyticsResponse {
  const range: AnalyticsTimeRange =
    rawRange === '30d' ? '30d' : rawRange === '90d' ? '90d' : '7d';

  const salesSeries = buildSalesSeries(range);
  const inventory = buildInventory();
  const gstInvoices = buildGstInvoices();

  const grossSales = salesSeries.reduce((acc, p) => acc + p.sales, 0);
  const totalExpenses = salesSeries.reduce((acc, p) => acc + p.expenses, 0);
  const totalGstCollected = salesSeries.reduce((acc, p) => acc + p.gstCollected, 0);
  const netTaxableSales = Math.max(0, grossSales - totalGstCollected);
  const netProfit = netTaxableSales - totalExpenses;
  const orderCount = salesSeries.reduce((acc, p) => acc + p.orders, 0);
  const avgOrderValue = orderCount > 0 ? Math.round(grossSales / orderCount) : 0;

  const lowStockCount = inventory.filter((i) => i.status === 'Low Stock').length;
  const criticalStockCount = inventory.filter((i) => i.status === 'Critical').length;

  const upiAmount = Math.round(grossSales * 0.56);
  const cashAmount = Math.round(grossSales * 0.27);
  const cardAmount = Math.max(0, grossSales - upiAmount - cashAmount);

  const growthMap: Record<AnalyticsTimeRange, number> = {
    '7d': 14.8,
    '30d': 19.4,
    '90d': 23.6,
  };

  return {
    range,
    generatedAt: new Date().toISOString(),
    store: {
      name: 'Bharat Super Mart & Gifts',
      gstin: '19AABCU9603R1ZM',
      location: 'Station Road, Kolkata, West Bengal',
      phone: '+91 98300 00000',
      upiId: 'bharatsupermart@okicici',
    },
    summary: {
      grossSales,
      totalExpenses,
      netTaxableSales,
      totalGstCollected,
      netProfit,
      orderCount,
      avgOrderValue,
      lowStockCount,
      criticalStockCount,
      salesGrowthPct: growthMap[range],
    },
    paymentBreakdown: [
      { mode: 'UPI', amount: upiAmount, sharePct: 56 },
      { mode: 'Cash', amount: cashAmount, sharePct: 27 },
      { mode: 'Card', amount: cardAmount, sharePct: 17 },
    ],
    salesSeries,
    inventory,
    gstInvoices,
  };
}
