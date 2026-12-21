import type {
  DailySummaryRow,
  PayoutBatch,
  WaterVendoConfig,
  WaterVendoPayload,
  WaterVendoTotals,
  WaterVendoTransaction,
} from "@/types/business";

export const DEFAULT_WATER_VENDO_CONFIG: WaterVendoConfig = {
  gallonCost: 20,
  spcShareRate: 0.4,
  partnerShareRate: 0.6,
  partnerName: "Ante Che2x",
};

export function parseDateKey(timeStr: string): string {
  const parsed = new Date(timeStr);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function formatSheetTimestamp(date: Date): string {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const mon = months[date.getMonth()];
  const day = String(date.getDate()).padStart(2, "0");
  const year = date.getFullYear();
  let hours = date.getHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${mon} ${day}, ${year} ${hours}:${mins} ${ampm}`;
}

export function formatPHP(value: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function computeWaterVendoAnalytics(
  transactions: WaterVendoTransaction[],
  config: WaterVendoConfig = DEFAULT_WATER_VENDO_CONFIG
): { dailySummary: DailySummaryRow[]; totals: WaterVendoTotals } {
  const dailyMap = new Map<
    string,
    {
      date: string;
      salesAmount: number;
      gallonExpense: number;
      otherExpense: number;
      notesList: string[];
    }
  >();

  for (const tx of transactions) {
    const dateKey = tx.dateKey || parseDateKey(tx.time);
    let bucket = dailyMap.get(dateKey);
    if (!bucket) {
      bucket = {
        date: dateKey,
        salesAmount: 0,
        gallonExpense: 0,
        otherExpense: 0,
        notesList: [],
      };
      dailyMap.set(dateKey, bucket);
    }

    const isIncome = tx.type.toLowerCase().includes("income");
    const isGallon = tx.category.toLowerCase().includes("gall");

    if (isIncome) {
      bucket.salesAmount += tx.amount;
    } else if (isGallon) {
      bucket.gallonExpense += tx.amount;
    } else {
      bucket.otherExpense += tx.amount;
    }

    if (tx.notes && tx.notes.trim()) {
      bucket.notesList.push(tx.notes.trim());
    }
  }

  const sortedDates = Array.from(dailyMap.keys()).sort();
  const dailySummary: DailySummaryRow[] = [];

  let totalSales = 0;
  let gallonExpense = 0;
  let otherExpense = 0;
  let gallonsSold = 0;
  let netProfit = 0;
  let spcShare = 0;
  let partnerShare = 0;

  for (const date of sortedDates) {
    const d = dailyMap.get(date)!;
    const totalExp = d.gallonExpense + d.otherExpense;
    const gallonCount =
      config.gallonCost > 0 ? d.gallonExpense / config.gallonCost : 0;
    const netAmount = d.salesAmount - totalExp;
    const spc = Number((netAmount * config.spcShareRate).toFixed(2));
    const partner = Number((netAmount * config.partnerShareRate).toFixed(2));

    dailySummary.push({
      date: d.date,
      salesAmount: Number(d.salesAmount.toFixed(2)),
      gallonExpense: Number(d.gallonExpense.toFixed(2)),
      otherExpense: Number(d.otherExpense.toFixed(2)),
      gallonCount: Number(gallonCount.toFixed(2)),
      netAmount: Number(netAmount.toFixed(2)),
      spcShare: spc,
      partnerShare: partner,
      notes: d.notesList.join("; "),
    });

    totalSales += d.salesAmount;
    gallonExpense += d.gallonExpense;
    otherExpense += d.otherExpense;
    gallonsSold += gallonCount;
    netProfit += netAmount;
    spcShare += spc;
    partnerShare += partner;
  }

  return {
    dailySummary,
    totals: {
      totalSales: Number(totalSales.toFixed(2)),
      gallonExpense: Number(gallonExpense.toFixed(2)),
      otherExpense: Number(otherExpense.toFixed(2)),
      gallonsSold: Number(gallonsSold.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      spcShare: Number(spcShare.toFixed(2)),
      partnerShare: Number(partnerShare.toFixed(2)),
    },
  };
}

export function getAvailableMonths(dailySummary: DailySummaryRow[]): string[] {
  const months = new Set<string>();
  for (const row of dailySummary) {
    if (row.date && row.date.length >= 7 && row.date !== "Unknown") {
      months.add(row.date.slice(0, 7));
    }
  }
  return Array.from(months).sort().reverse();
}

export function formatMonthLabel(yyyyMm: string): string {
  const [year, month] = yyyyMm.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  if (Number.isNaN(date.getTime())) return yyyyMm;
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function buildPayloadFromTransactions(
  transactions: WaterVendoTransaction[],
  config: WaterVendoConfig = DEFAULT_WATER_VENDO_CONFIG
): WaterVendoPayload {
  const { dailySummary, totals } = computeWaterVendoAnalytics(
    transactions,
    config
  );
  return {
    ok: true,
    business: "water-vendo",
    spreadsheetId: "1EegDYeVXwDKzxnYz1DZzAxCQbRO7sGQYsbe7AG-ig5k",
    sheetName: "export_12_20_26_1019",
    updatedAt: new Date().toISOString(),
    config,
    totals,
    dailySummary,
    transactions,
  };
}

export function exportDailySummaryToCsv(rows: DailySummaryRow[]): string {
  const headers = [
    "Date",
    "Sales Amount",
    "Gallon Expense",
    "Gallon Count (Qty)",
    "Net Amount",
    "SPC Shares (40%)",
    "Ante Che2x Shares (60%)",
    "Notes",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.date,
        r.salesAmount.toFixed(2),
        r.gallonExpense.toFixed(2),
        r.gallonCount,
        r.netAmount.toFixed(2),
        r.spcShare.toFixed(2),
        r.partnerShare.toFixed(2),
        `"${(r.notes || "").replace(/"/g, '""')}"`,
      ].join(",")
    ),
  ];
  return lines.join("\n");
}

export function formatShortDateRange(startDate: string, endDate: string): string {
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return iso;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };
  return `${fmt(startDate)} – ${fmt(endDate)}`;
}

export function computeBatchMetrics(
  transactions: WaterVendoTransaction[],
  startDate: string,
  endDate: string,
  config: WaterVendoConfig = DEFAULT_WATER_VENDO_CONFIG
): {
  totals: WaterVendoTotals;
  dailySummary: DailySummaryRow[];
  transactionCount: number;
} {
  const scoped = transactions.filter((tx) => {
    const d = tx.dateKey || parseDateKey(tx.time);
    return d >= startDate && d <= endDate;
  });
  const { dailySummary, totals } = computeWaterVendoAnalytics(scoped, config);
  return {
    totals,
    dailySummary,
    transactionCount: scoped.length,
  };
}

export const DEFAULT_SEED_BATCHES: PayoutBatch[] = [
  {
    id: "batch-nov29-dec13-2026",
    name: "Nov 29 – Dec 13, 2026",
    startDate: "2026-11-29",
    endDate: "2026-12-13",
    spcPaid: false,
    spcPaidAt: "",
    partnerPaid: false,
    partnerPaidAt: "",
    notes: "Sample payout batch (Nov 29 – Dec 13)",
    createdAt: "2026-12-14T00:00:00.000Z",
  },
];

