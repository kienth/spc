export type TransactionType = "(+) Income" | "(-) Expense";

export interface WaterVendoTransaction {
  rowIndex: number;
  time: string;
  dateKey: string; // YYYY-MM-DD
  type: TransactionType | string;
  amount: number;
  category: string;
  account: string;
  notes: string;
}

export interface DailySummaryRow {
  date: string; // YYYY-MM-DD
  salesAmount: number;
  gallonExpense: number;
  otherExpense: number;
  gallonCount: number;
  netAmount: number;
  spcShare: number;
  partnerShare: number;
  notes: string;
}

export interface WaterVendoTotals {
  totalSales: number;
  gallonExpense: number;
  otherExpense: number;
  gallonsSold: number;
  netProfit: number;
  spcShare: number;
  partnerShare: number;
}

export interface WaterVendoConfig {
  gallonCost: number;
  spcShareRate: number;
  partnerShareRate: number;
  partnerName: string;
}

export interface PayoutBatch {
  id: string;
  rowIndex?: number;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  spcPaid: boolean;
  spcPaidAt: string;
  partnerPaid: boolean;
  partnerPaidAt: string;
  notes: string;
  createdAt: string;
}

export interface PayoutBatchFormInput {
  name: string;
  startDate: string;
  endDate: string;
  notes: string;
}

export interface WaterVendoPayload {
  ok: boolean;
  business: "water-vendo";
  spreadsheetId: string;
  sheetName: string;
  updatedAt: string;
  config: WaterVendoConfig;
  totals: WaterVendoTotals;
  dailySummary: DailySummaryRow[];
  transactions: WaterVendoTransaction[];
  batches?: PayoutBatch[];
  error?: string;
}

export interface TransactionFormInput {
  time: string;
  type: TransactionType;
  amount: number;
  category: string;
  account: string;
  notes: string;
}
