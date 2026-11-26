export type PaymentMode = 'UPI' | 'Cash' | 'Card';

export interface ShopTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'sale' | 'expense';
  item: string;
  category: string;
  qty: number;
  amount: number; // total ₹
  paymentMode: PaymentMode;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  stock: number;
  reorderLevel: number;
  buyPrice: number;
  sellPrice: number;
}

export interface KhataEntry {
  id: string;
  customerName: string;
  phone: string;
  note: string;
  givenAmount: number; // Credit given to customer (udhar)
  receivedAmount: number; // Payment received
  updatedAt: string; // YYYY-MM-DD
}

export interface InvoiceLineItem {
  id: string;
  name: string;
  hsn: string;
  qty: number;
  rate: number;
  gstPct: number;
}

export interface InvoiceDraft {
  docType: 'TAX INVOICE' | 'QUOTATION' | 'ESTIMATE';
  invoiceNo: string;
  date: string;
  shopName: string;
  shopGstin: string;
  shopPhone: string;
  shopAddress: string;
  upiId: string;
  customerName: string;
  customerPhone: string;
  taxMode: 'cgst_sgst' | 'igst';
  discountAmount: number;
  items: InvoiceLineItem[];
}
