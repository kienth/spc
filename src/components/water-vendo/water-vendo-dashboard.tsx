"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Terminal,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BatchPayouts } from "@/components/water-vendo/batch-payouts";
import { ChartsPanel } from "@/components/water-vendo/charts-panel";
import { KpiCards } from "@/components/water-vendo/kpi-cards";
import { TransactionDialog } from "@/components/water-vendo/transaction-dialog";
import { WATER_VENDO_SEED_TRANSACTIONS } from "@/data/water-vendo-seed";
import {
  createRemoteBatch,
  createRemoteTransaction,
  deleteRemoteBatch,
  deleteRemoteTransaction,
  fetchWaterVendoData,
  getSavedAppsScriptUrl,
  loadLocalBatches,
  saveAppsScriptUrl,
  saveLocalBatches,
  testAppsScriptHealth,
  updateRemoteBatchPayment,
  updateRemoteTransaction,
} from "@/lib/apps-script-api";
import {
  buildPayloadFromTransactions,
  computeWaterVendoAnalytics,
  DEFAULT_SEED_BATCHES,
  DEFAULT_WATER_VENDO_CONFIG,
  exportDailySummaryToCsv,
  formatMonthLabel,
  formatNumber,
  formatPHP,
  formatSheetTimestamp,
  getAvailableMonths,
  parseDateKey,
} from "@/lib/water-vendo";
import type {
  PayoutBatch,
  PayoutBatchFormInput,
  TransactionFormInput,
  WaterVendoPayload,
  WaterVendoTransaction,
} from "@/types/business";

interface WaterVendoDashboardProps {
  activeTab: string;
  onActiveTabChange: (tab: string) => void;
  onConnectionStatusChange: (connected: boolean) => void;
}

export function WaterVendoDashboard({
  activeTab,
  onActiveTabChange,
  onConnectionStatusChange,
}: WaterVendoDashboardProps) {
  const [payload, setPayload] = useState<WaterVendoPayload>(() =>
    buildPayloadFromTransactions(
      WATER_VENDO_SEED_TRANSACTIONS,
      DEFAULT_WATER_VENDO_CONFIG
    )
  );
  const [apiUrl, setApiUrl] = useState("");
  const [draftApiUrl, setDraftApiUrl] = useState("");
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [healthMessage, setHealthMessage] = useState<string | null>(null);

  // Filters
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  // Transaction dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<WaterVendoTransaction | null>(null);

  // Payout batches (synced to Google Sheet when live, or localStorage when in snapshot mode)
  const [batches, setBatches] = useState<PayoutBatch[]>(DEFAULT_SEED_BATCHES);

  const loadFromAppsScript = useCallback(
    async (url: string) => {
      if (!url) {
        setIsLive(false);
        onConnectionStatusChange(false);
        return;
      }
      setLoading(true);
      setSyncError(null);
      try {
        const remote = await fetchWaterVendoData(url);
        setPayload(remote);
        if (Array.isArray(remote.batches)) {
          setBatches(remote.batches);
        }
        setIsLive(true);
        onConnectionStatusChange(true);
      } catch (err) {
        setIsLive(false);
        onConnectionStatusChange(false);
        setSyncError(
          err instanceof Error
            ? err.message
            : "Could not reach Apps Script Web App"
        );
      } finally {
        setLoading(false);
      }
    },
    [onConnectionStatusChange]
  );

  useEffect(() => {
    setBatches(loadLocalBatches(DEFAULT_SEED_BATCHES));
    const saved = getSavedAppsScriptUrl();
    setApiUrl(saved);
    setDraftApiUrl(saved);
    if (saved) {
      void loadFromAppsScript(saved);
    }
  }, [loadFromAppsScript]);

  const availableMonths = useMemo(
    () => getAvailableMonths(payload.dailySummary),
    [payload.dailySummary]
  );

  const filteredTransactions = useMemo(() => {
    return payload.transactions.filter((tx) => {
      if (selectedMonth !== "all" && !tx.dateKey.startsWith(selectedMonth)) {
        return false;
      }
      if (typeFilter === "income" && !tx.type.toLowerCase().includes("income")) {
        return false;
      }
      if (
        typeFilter === "expense" &&
        !tx.type.toLowerCase().includes("expense")
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${tx.time} ${tx.type} ${tx.category} ${tx.account} ${tx.notes} ${tx.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payload.transactions, selectedMonth, typeFilter, searchQuery]);

  const filteredAnalytics = useMemo(() => {
    const monthScopedTx =
      selectedMonth === "all"
        ? payload.transactions
        : payload.transactions.filter((tx) =>
            tx.dateKey.startsWith(selectedMonth)
          );
    return computeWaterVendoAnalytics(monthScopedTx, payload.config);
  }, [payload.transactions, payload.config, selectedMonth]);

  const searchedDailySummary = useMemo(() => {
    if (!searchQuery.trim()) return filteredAnalytics.dailySummary;
    const q = searchQuery.toLowerCase();
    return filteredAnalytics.dailySummary.filter(
      (row) =>
        row.date.toLowerCase().includes(q) ||
        row.notes.toLowerCase().includes(q)
    );
  }, [filteredAnalytics.dailySummary, searchQuery]);

  async function handleSaveTransaction(
    input: TransactionFormInput,
    rowIndex?: number
  ) {
    if (isLive && apiUrl) {
      const updated = rowIndex
        ? await updateRemoteTransaction(apiUrl, rowIndex, input)
        : await createRemoteTransaction(apiUrl, input);
      setPayload(updated);
      return;
    }

    // Local snapshot mode mutation
    setPayload((prev) => {
      let nextTransactions: WaterVendoTransaction[];
      if (rowIndex) {
        nextTransactions = prev.transactions.map((tx) =>
          tx.rowIndex === rowIndex
            ? {
                ...tx,
                ...input,
                dateKey: parseDateKey(input.time),
              }
            : tx
        );
      } else {
        const maxRow = prev.transactions.reduce(
          (max, tx) => Math.max(max, tx.rowIndex),
          1
        );
        nextTransactions = [
          ...prev.transactions,
          {
            rowIndex: maxRow + 1,
            ...input,
            dateKey: parseDateKey(input.time),
          },
        ];
      }
      return buildPayloadFromTransactions(nextTransactions, prev.config);
    });
  }

  async function handleDeleteTransaction(tx: WaterVendoTransaction) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Delete ${tx.type} of ${formatPHP(tx.amount)} on ${tx.time}?`
      )
    ) {
      return;
    }

    if (isLive && apiUrl) {
      setLoading(true);
      try {
        const updated = await deleteRemoteTransaction(apiUrl, tx.rowIndex);
        setPayload(updated);
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : "Failed to delete row"
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    setPayload((prev) => {
      const next = prev.transactions.filter((t) => t.rowIndex !== tx.rowIndex);
      return buildPayloadFromTransactions(next, prev.config);
    });
  }

  async function handleCreateBatch(input: PayoutBatchFormInput) {
    if (isLive && apiUrl) {
      const updated = await createRemoteBatch(apiUrl, input);
      setPayload(updated);
      if (Array.isArray(updated.batches)) {
        setBatches(updated.batches);
      }
      return;
    }

    const newBatch: PayoutBatch = {
      id: `batch-${Date.now()}`,
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      spcPaid: false,
      spcPaidAt: "",
      partnerPaid: false,
      partnerPaidAt: "",
      notes: input.notes,
      createdAt: formatSheetTimestamp(new Date()),
    };
    setBatches((prev) => {
      const next = [newBatch, ...prev];
      saveLocalBatches(next);
      return next;
    });
  }

  async function handleUpdateBatchPayment(
    batchId: string,
    updates: { spcPaid?: boolean; partnerPaid?: boolean; markAllPaid?: boolean }
  ) {
    if (isLive && apiUrl) {
      const updated = await updateRemoteBatchPayment(apiUrl, batchId, updates);
      setPayload(updated);
      if (Array.isArray(updated.batches)) {
        setBatches(updated.batches);
      }
      return;
    }

    const nowLabel = formatSheetTimestamp(new Date());
    setBatches((prev) => {
      const next = prev.map((b) => {
        if (b.id !== batchId) return b;
        if (updates.markAllPaid) {
          return {
            ...b,
            spcPaid: true,
            spcPaidAt: b.spcPaidAt || nowLabel,
            partnerPaid: true,
            partnerPaidAt: b.partnerPaidAt || nowLabel,
          };
        }
        return {
          ...b,
          spcPaid:
            typeof updates.spcPaid === "boolean" ? updates.spcPaid : b.spcPaid,
          spcPaidAt:
            typeof updates.spcPaid === "boolean"
              ? updates.spcPaid
                ? nowLabel
                : ""
              : b.spcPaidAt,
          partnerPaid:
            typeof updates.partnerPaid === "boolean"
              ? updates.partnerPaid
              : b.partnerPaid,
          partnerPaidAt:
            typeof updates.partnerPaid === "boolean"
              ? updates.partnerPaid
                ? nowLabel
                : ""
              : b.partnerPaidAt,
        };
      });
      saveLocalBatches(next);
      return next;
    });
  }

  async function handleDeleteBatch(batchId: string) {
    if (isLive && apiUrl) {
      const updated = await deleteRemoteBatch(apiUrl, batchId);
      setPayload(updated);
      if (Array.isArray(updated.batches)) {
        setBatches(updated.batches);
      }
      return;
    }

    setBatches((prev) => {
      const next = prev.filter((b) => b.id !== batchId);
      saveLocalBatches(next);
      return next;
    });
  }

  function handleExportCsv() {
    const csv = exportDailySummaryToCsv(filteredAnalytics.dailySummary);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `water-vendo-summary-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleTestConnection() {
    const trimmed = draftApiUrl.trim();
    if (!trimmed) {
      setHealthMessage("Please enter a deployed Apps Script Web App URL.");
      return;
    }
    setHealthMessage("Testing connection...");
    try {
      const res = await testAppsScriptHealth(trimmed);
      if (res.ok) {
        setHealthMessage(
          `Connected! Spreadsheet: "${res.spreadsheetName}" (${res.sheets?.join(", ")})`
        );
      } else {
        setHealthMessage(`Error: ${res.error || "Unknown response"}`);
      }
    } catch (err) {
      setHealthMessage(
        `Connection failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  async function handleSaveApiUrl() {
    const trimmed = draftApiUrl.trim();
    saveAppsScriptUrl(trimmed);
    setApiUrl(trimmed);
    if (trimmed) {
      await loadFromAppsScript(trimmed);
    } else {
      setIsLive(false);
      onConnectionStatusChange(false);
      setPayload(
        buildPayloadFromTransactions(
          WATER_VENDO_SEED_TRANSACTIONS,
          DEFAULT_WATER_VENDO_CONFIG
        )
      );
    }
  }

  const spcPct = Math.round(payload.config.spcShareRate * 100);
  const partnerPct = Math.round(payload.config.partnerShareRate * 100);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">Water Vendo</h1>
            {isLive ? (
              <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                <Cloud className="size-3" />
                Live Google Sheet
              </Badge>
            ) : (
              <Badge variant="secondary" className="gap-1 text-amber-700 dark:text-amber-300">
                <CloudOff className="size-3" />
                Sheet Snapshot
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Daily sales, gallon inventory (@ ₱{payload.config.gallonCost}/gal),
            and {spcPct}/{partnerPct} profit sharing with{" "}
            {payload.config.partnerName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedMonth}
            onValueChange={(v) => v && setSelectedMonth(v)}
          >
            <SelectTrigger className="w-[165px]">
              <SelectValue placeholder="Filter month" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Months</SelectItem>
              {availableMonths.map((m) => (
                <SelectItem key={m} value={m}>
                  {formatMonthLabel(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isLive && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadFromAppsScript(apiUrl)}
              disabled={loading}
              className="gap-1.5"
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
              Sync
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="gap-1.5"
          >
            <Download className="size-4" />
            CSV
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setEditingTx(null);
              setDialogOpen(true);
            }}
            className="gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
          >
            <Plus className="size-4" />
            Add Transaction
          </Button>
        </div>
      </div>

      {syncError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Sync error: {syncError}
        </div>
      )}

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={onActiveTabChange}>
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="batches">
            Batch Payouts ({batches.length})
          </TabsTrigger>
          <TabsTrigger value="daily">Daily Summary &amp; Shares</TabsTrigger>
          <TabsTrigger value="transactions">
            Transactions ({filteredTransactions.length})
          </TabsTrigger>
          <TabsTrigger value="settings">Sheet Sync &amp; Clasp</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="mt-4 space-y-6">
          <KpiCards
            totals={filteredAnalytics.totals}
            config={payload.config}
            operatingDays={filteredAnalytics.dailySummary.length}
          />

          <ChartsPanel
            dailySummary={filteredAnalytics.dailySummary}
            config={payload.config}
          />

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Recent Daily Entries</CardTitle>
                <CardDescription>
                  Latest 6 operating days from Daily Summary &amp; Shares
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onActiveTabChange("daily")}
              >
                View all
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Sales</TableHead>
                      <TableHead className="text-right">Gallon Exp.</TableHead>
                      <TableHead className="text-right">Gallons</TableHead>
                      <TableHead className="text-right">Net Amount</TableHead>
                      <TableHead className="text-right">
                        SPC ({spcPct}%)
                      </TableHead>
                      <TableHead className="text-right">
                        {payload.config.partnerName} ({partnerPct}%)
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...filteredAnalytics.dailySummary]
                      .reverse()
                      .slice(0, 6)
                      .map((row) => (
                        <TableRow key={row.date}>
                          <TableCell className="font-medium">
                            {row.date}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPHP(row.salesAmount)}
                          </TableCell>
                          <TableCell className="text-right text-rose-600 dark:text-rose-400">
                            {formatPHP(row.gallonExpense)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumber(row.gallonCount, 0)}
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold ${
                              row.netAmount < 0
                                ? "text-rose-600"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {formatPHP(row.netAmount)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPHP(row.spcShare)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPHP(row.partnerShare)}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* BATCH PAYOUTS TAB */}
        <TabsContent value="batches" className="mt-4">
          <BatchPayouts
            batches={batches}
            transactions={payload.transactions}
            config={payload.config}
            isLiveConnected={isLive}
            onCreateBatch={handleCreateBatch}
            onUpdatePayment={handleUpdateBatchPayment}
            onDeleteBatch={handleDeleteBatch}
          />
        </TabsContent>

        {/* DAILY SUMMARY & SHARES TAB */}
        <TabsContent value="daily" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  Daily Summary &amp; Profit Sharing
                </CardTitle>
                <CardDescription>
                  Consolidated daily performance matching your Google Sheet tab
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search date or notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Sales Amount</TableHead>
                      <TableHead className="text-right">
                        Gallon Expense
                      </TableHead>
                      <TableHead className="text-right">
                        Gallon Count (Qty)
                      </TableHead>
                      <TableHead className="text-right">Net Amount</TableHead>
                      <TableHead className="text-right">
                        SPC Shares ({spcPct}%)
                      </TableHead>
                      <TableHead className="text-right">
                        {payload.config.partnerName} ({partnerPct}%)
                      </TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {searchedDailySummary.map((row) => (
                      <TableRow key={row.date}>
                        <TableCell className="font-medium whitespace-nowrap">
                          {row.date}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatPHP(row.salesAmount)}
                        </TableCell>
                        <TableCell className="text-right text-rose-600 dark:text-rose-400">
                          {formatPHP(row.gallonExpense)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatNumber(row.gallonCount, 0)}
                        </TableCell>
                        <TableCell
                          className={`text-right font-semibold ${
                            row.netAmount < 0
                              ? "text-rose-600"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {formatPHP(row.netAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatPHP(row.spcShare)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatPHP(row.partnerShare)}
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">
                          {row.notes || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow className="font-bold">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right">
                        {formatPHP(filteredAnalytics.totals.totalSales)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatPHP(filteredAnalytics.totals.gallonExpense)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatNumber(filteredAnalytics.totals.gallonsSold, 0)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatPHP(filteredAnalytics.totals.netProfit)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatPHP(filteredAnalytics.totals.spcShare)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatPHP(filteredAnalytics.totals.partnerShare)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* RAW TRANSACTIONS TAB */}
        <TabsContent value="transactions" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  Transaction Ledger ({payload.sheetName})
                </CardTitle>
                <CardDescription>
                  Raw income and expense entries synced with Google Sheets
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search transactions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <Select
                  value={typeFilter}
                  onValueChange={(v) => v && setTypeFilter(v)}
                >
                  <SelectTrigger className="w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="income">(+) Income</SelectItem>
                    <SelectItem value="expense">(-) Expense</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Account</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...filteredTransactions].reverse().map((tx) => {
                      const isIncome = tx.type.toLowerCase().includes("income");
                      return (
                        <TableRow key={`${tx.rowIndex}-${tx.time}`}>
                          <TableCell className="whitespace-nowrap text-xs font-medium">
                            {tx.time}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={isIncome ? "default" : "destructive"}
                              className={
                                isIncome
                                  ? "bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-300"
                                  : "bg-rose-600/15 text-rose-700 hover:bg-rose-600/20 dark:text-rose-300"
                              }
                            >
                              {tx.type}
                            </Badge>
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold ${
                              isIncome
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {isIncome ? "+" : "-"}
                            {formatPHP(tx.amount)}
                          </TableCell>
                          <TableCell>{tx.category}</TableCell>
                          <TableCell>{tx.account}</TableCell>
                          <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                            {tx.notes || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit transaction"
                                onClick={() => {
                                  setEditingTx(tx);
                                  setDialogOpen(true);
                                }}
                              >
                                <Edit3 className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Delete transaction"
                                className="text-destructive hover:text-destructive"
                                onClick={() => void handleDeleteTransaction(tx)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SETTINGS & CLASP TAB */}
        <TabsContent value="settings" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Google Apps Script Connection
                </CardTitle>
                <CardDescription>
                  Connect your deployed Apps Script Web App URL to enable live
                  read &amp; write sync with Google Sheets.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="apps-script-url">Web App URL (/exec)</Label>
                  <Input
                    id="apps-script-url"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={draftApiUrl}
                    onChange={(e) => setDraftApiUrl(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleTestConnection()}
                  >
                    Test Connection
                  </Button>
                  <Button size="sm" onClick={() => void handleSaveApiUrl()}>
                    Save &amp; Sync
                  </Button>
                </div>

                {healthMessage && (
                  <div className="flex items-start gap-2 rounded-md bg-muted p-3 text-xs">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-sky-600" />
                    <span>{healthMessage}</span>
                  </div>
                )}

                <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    Connected Spreadsheet ID
                  </p>
                  <code className="mt-1 block break-all font-mono text-[11px]">
                    1EegDYeVXwDKzxnYz1DZzAxCQbRO7sGQYsbe7AG-ig5k
                  </code>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Terminal className="size-4" />
                  Deploy Backend via Clasp
                </CardTitle>
                <CardDescription>
                  Push and deploy <code>backend/appscript/Code.gs</code> from
                  your terminal using clasp.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-100">
{`# 1. Login to Google Apps Script
npm run clasp:login

# 2. Bind new Apps Script project to your Sheet
npm run clasp:create

# 3. Push Code.gs & appsscript.json
npm run clasp:push

# 4. Deploy as Web App
npm run clasp:deploy

# 5. Open in browser to copy the Web App URL
npm run clasp:open`}
                </pre>
                <div className="space-y-1.5 rounded-lg border border-sky-500/25 bg-sky-500/5 p-3 text-xs">
                  <p className="font-semibold text-sky-700 dark:text-sky-300">
                    Where to find your Web App URL:
                  </p>
                  <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
                    <li>
                      Run <code className="font-mono">npm run clasp:open</code>{" "}
                      (or open your Google Sheet &rarr; <strong>Extensions</strong>{" "}
                      &rarr; <strong>Apps Script</strong>).
                    </li>
                    <li>
                      Click <strong>Deploy</strong> (top right) &rarr;{" "}
                      <strong>New deployment</strong> (or{" "}
                      <strong>Manage deployments</strong>).
                    </li>
                    <li>
                      Choose type <strong>Web app</strong>, set{" "}
                      <strong>Execute as: Me</strong> and{" "}
                      <strong>Who has access: Anyone</strong>, then click{" "}
                      <strong>Deploy</strong>.
                    </li>
                    <li>
                      Copy the <strong>Web app URL</strong> (starts with{" "}
                      <code className="font-mono">
                        https://script.google.com/macros/s/.../exec
                      </code>
                      ) and paste it on the left!
                    </li>
                  </ol>
                </div>
                <p className="text-muted-foreground">
                  For GitHub Pages deployment, add{" "}
                  <code className="font-mono">NEXT_PUBLIC_APPS_SCRIPT_URL</code>{" "}
                  as a repository variable in GitHub Settings &rarr; Secrets and
                  variables &rarr; Actions.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <TransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingTransaction={editingTx}
        onSubmit={handleSaveTransaction}
        isLiveConnected={isLive}
      />
    </div>
  );
}
