"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Edit3,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Terminal,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaginationControls } from "@/components/ui/pagination-controls";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
  createRemoteTransactionsBulk,
  deleteRemoteBatch,
  deleteRemoteTransaction,
  fetchWaterVendoData,
  getSavedApiPin,
  getSavedAppsScriptUrl,
  loadLocalBatches,
  PinRequiredError,
  saveApiPin,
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
  formatDateOnlyDisplay,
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
  const [apiPin, setApiPin] = useState("");
  const [draftApiPin, setDraftApiPin] = useState("");
  const [pinLocked, setPinLocked] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [deletingRow, setDeletingRow] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [healthMessage, setHealthMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters & Pagination
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [dailyPage, setDailyPage] = useState(1);
  const [dailyPageSize, setDailyPageSize] = useState(10);
  const [txPage, setTxPage] = useState(1);
  const [txPageSize, setTxPageSize] = useState(15);

  // Dialog / Sheet
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<WaterVendoTransaction | null>(null);
  const [batches, setBatches] = useState<PayoutBatch[]>(DEFAULT_SEED_BATCHES);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadFromAppsScript = useCallback(
    async (url: string, pin?: string, silent = false) => {
      if (!url) {
        setIsLive(false);
        setPinLocked(false);
        setInitialLoading(false);
        onConnectionStatusChange(false);
        return;
      }
      setSyncing(true);
      setSyncError(null);
      try {
        const remote = await fetchWaterVendoData(url, pin);
        setPayload(remote);
        if (Array.isArray(remote.batches)) {
          setBatches(remote.batches);
        }
        setPinLocked(false);
        setIsLive(true);
        onConnectionStatusChange(true);
        if (!silent) showToast("Synced with Google Sheet");
      } catch (err) {
        setIsLive(false);
        onConnectionStatusChange(false);
        if (err instanceof PinRequiredError) {
          setPinLocked(true);
          setSyncError(null);
        } else {
          setPinLocked(false);
          setSyncError(
            err instanceof Error ? err.message : "Could not reach Apps Script"
          );
        }
      } finally {
        setSyncing(false);
        setInitialLoading(false);
      }
    },
    [onConnectionStatusChange, showToast]
  );

  useEffect(() => {
    setBatches(loadLocalBatches(DEFAULT_SEED_BATCHES));
    const saved = getSavedAppsScriptUrl();
    const savedPin = getSavedApiPin();
    setApiUrl(saved);
    setDraftApiUrl(saved);
    setApiPin(savedPin);
    setDraftApiPin(savedPin);
    if (saved) {
      void loadFromAppsScript(saved, savedPin, true);
    } else {
      setInitialLoading(false);
    }
  }, [loadFromAppsScript]);

  // Reset pagination when filters change
  useEffect(() => {
    setDailyPage(1);
    setTxPage(1);
  }, [selectedMonth, searchQuery, typeFilter]);

  const availableMonths = useMemo(
    () => getAvailableMonths(payload.dailySummary),
    [payload.dailySummary]
  );

  const filteredTransactions = useMemo(() => {
    const filtered = payload.transactions.filter((tx) => {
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
        const hay =
          `${tx.time} ${tx.type} ${tx.category} ${tx.account} ${tx.notes} ${tx.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...filtered].reverse();
  }, [payload.transactions, selectedMonth, typeFilter, searchQuery]);

  const paginatedTransactions = useMemo(() => {
    const start = (txPage - 1) * txPageSize;
    return filteredTransactions.slice(start, start + txPageSize);
  }, [filteredTransactions, txPage, txPageSize]);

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
    const base = [...filteredAnalytics.dailySummary].reverse();
    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (row) =>
        row.date.toLowerCase().includes(q) ||
        row.notes.toLowerCase().includes(q)
    );
  }, [filteredAnalytics.dailySummary, searchQuery]);

  const paginatedDailySummary = useMemo(() => {
    const start = (dailyPage - 1) * dailyPageSize;
    return searchedDailySummary.slice(start, start + dailyPageSize);
  }, [searchedDailySummary, dailyPage, dailyPageSize]);

  async function handleSaveTransaction(
    input: TransactionFormInput,
    rowIndex?: number
  ) {
    if (isLive && apiUrl) {
      const updated = rowIndex
        ? await updateRemoteTransaction(apiUrl, rowIndex, input, apiPin)
        : await createRemoteTransaction(apiUrl, input, apiPin);
      setPayload(updated);
      showToast(rowIndex ? "Transaction updated" : "Transaction saved");
      return;
    }

    setPayload((prev) => {
      let nextTransactions: WaterVendoTransaction[];
      if (rowIndex) {
        nextTransactions = prev.transactions.map((tx) =>
          tx.rowIndex === rowIndex
            ? { ...tx, ...input, dateKey: parseDateKey(input.time) }
            : tx
        );
      } else {
        const maxRow = prev.transactions.reduce(
          (max, tx) => Math.max(max, tx.rowIndex),
          1
        );
        nextTransactions = [
          ...prev.transactions,
          { rowIndex: maxRow + 1, ...input, dateKey: parseDateKey(input.time) },
        ];
      }
      return buildPayloadFromTransactions(nextTransactions, prev.config);
    });
    showToast(rowIndex ? "Transaction updated" : "Transaction added");
  }

  async function handleSaveTransactionsBulk(items: TransactionFormInput[]) {
    if (isLive && apiUrl) {
      const updated = await createRemoteTransactionsBulk(apiUrl, items, apiPin);
      setPayload(updated);
      showToast(`Saved ${items.length} transactions`);
      return;
    }

    setPayload((prev) => {
      let nextRow = prev.transactions.reduce(
        (max, tx) => Math.max(max, tx.rowIndex),
        1
      );
      const appended: WaterVendoTransaction[] = items.map((input) => {
        nextRow += 1;
        return {
          rowIndex: nextRow,
          ...input,
          dateKey: parseDateKey(input.time),
        };
      });
      return buildPayloadFromTransactions(
        [...prev.transactions, ...appended],
        prev.config
      );
    });
    showToast(`Added ${items.length} transactions`);
  }

  async function handleDeleteTransaction(tx: WaterVendoTransaction) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Delete ${tx.type} (${formatPHP(tx.amount)}) on ${formatDateOnlyDisplay(
          tx.time
        )}?`
      )
    ) {
      return;
    }

    if (isLive && apiUrl) {
      setDeletingRow(tx.rowIndex);
      try {
        const updated = await deleteRemoteTransaction(
          apiUrl,
          tx.rowIndex,
          apiPin
        );
        setPayload(updated);
        showToast("Transaction deleted");
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : "Failed to delete row"
        );
      } finally {
        setDeletingRow(null);
      }
      return;
    }

    setPayload((prev) => {
      const next = prev.transactions.filter((t) => t.rowIndex !== tx.rowIndex);
      return buildPayloadFromTransactions(next, prev.config);
    });
    showToast("Transaction deleted");
  }

  async function handleCreateBatch(input: PayoutBatchFormInput) {
    if (isLive && apiUrl) {
      const updated = await createRemoteBatch(apiUrl, input, apiPin);
      setPayload(updated);
      if (Array.isArray(updated.batches)) {
        setBatches(updated.batches);
      }
      showToast("Batch created");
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
    showToast("Batch created");
  }

  async function handleUpdateBatchPayment(
    batchId: string,
    updates: { spcPaid?: boolean; partnerPaid?: boolean; markAllPaid?: boolean }
  ) {
    if (isLive && apiUrl) {
      const updated = await updateRemoteBatchPayment(
        apiUrl,
        batchId,
        updates,
        apiPin
      );
      setPayload(updated);
      if (Array.isArray(updated.batches)) {
        setBatches(updated.batches);
      }
      showToast(updates.markAllPaid ? "Batch settled" : "Payout updated");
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
    showToast(updates.markAllPaid ? "Batch settled" : "Payout updated");
  }

  async function handleDeleteBatch(batchId: string) {
    if (isLive && apiUrl) {
      const updated = await deleteRemoteBatch(apiUrl, batchId, apiPin);
      setPayload(updated);
      if (Array.isArray(updated.batches)) {
        setBatches(updated.batches);
      }
      showToast("Batch deleted");
      return;
    }

    setBatches((prev) => {
      const next = prev.filter((b) => b.id !== batchId);
      saveLocalBatches(next);
      return next;
    });
    showToast("Batch deleted");
  }

  function handleExportCsv() {
    const csv = exportDailySummaryToCsv(filteredAnalytics.dailySummary);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `water-vendo-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV exported");
  }

  async function handleTestConnection() {
    const trimmed = draftApiUrl.trim();
    if (!trimmed) {
      setHealthMessage("Enter your Web App URL first.");
      return;
    }
    setHealthMessage("Testing...");
    try {
      const res = await testAppsScriptHealth(trimmed, draftApiPin.trim());
      if (res.ok) {
        setHealthMessage(
          `Connected · ${res.spreadsheetName}${res.pinRequired ? " (PIN on)" : ""}`
        );
      } else if (res.unauthorized) {
        setHealthMessage("Invalid PIN.");
      } else {
        setHealthMessage(res.error || "Connection error");
      }
    } catch (err) {
      setHealthMessage(
        err instanceof Error ? err.message : "Connection failed"
      );
    }
  }

  async function handleSaveApiUrl() {
    const trimmed = draftApiUrl.trim();
    const trimmedPin = draftApiPin.trim();
    saveAppsScriptUrl(trimmed);
    saveApiPin(trimmedPin);
    setApiUrl(trimmed);
    setApiPin(trimmedPin);
    if (trimmed) {
      await loadFromAppsScript(trimmed, trimmedPin);
    } else {
      setIsLive(false);
      setPinLocked(false);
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

  const mobileNavItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    {
      id: "batches",
      label: "Batches",
      icon: Layers,
      badge: batches.length > 0 ? batches.length : undefined,
    },
    { id: "daily", label: "Daily", icon: CalendarDays },
    { id: "transactions", label: "Ledger", icon: ReceiptText },
    { id: "settings", label: "Sync", icon: Settings2 },
  ];

  return (
    <>
    <div className="space-y-5 pb-24 md:pb-0">
      {/* Compact Responsive Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Water Vendo
          </h1>
          {isLive ? (
            <Badge className="gap-1 bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-300">
              <Cloud className="size-3" />
              Live
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1">
              <CloudOff className="size-3" />
              Offline
            </Badge>
          )}
          <span className="hidden text-xs text-muted-foreground sm:inline">
            ₱{payload.config.gallonCost}/gal · {spcPct}/{partnerPct}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedMonth}
            onValueChange={(v) => v && setSelectedMonth(v)}
          >
            <SelectTrigger className="h-8 flex-1 text-xs sm:w-[150px] sm:flex-none">
              <SelectValue placeholder="Month" />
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
              onClick={() => void loadFromAppsScript(apiUrl, apiPin)}
              disabled={syncing}
              aria-label="Sync Google Sheet"
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <RefreshCw
                className={`size-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Sync</span>
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            aria-label="Export CSV"
            className="h-8 gap-1.5 px-2.5 text-xs"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">CSV</span>
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setEditingTx(null);
              setDialogOpen(true);
            }}
            className="h-8 gap-1 bg-sky-600 px-3 text-xs text-white transition-transform hover:bg-sky-700 active:scale-[0.98]"
          >
            <Plus className="size-3.5" />
            Add
          </Button>
        </div>
      </div>

      {/* PIN Unlock Banner */}
      {pinLocked && (
        <Card className="border-amber-500/40 bg-amber-500/5 animate-fade-in">
          <CardContent className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Lock className="size-4 shrink-0 text-amber-600" />
              <span>PIN required</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveApiUrl();
              }}
              className="flex items-center gap-2"
            >
              <Input
                type="password"
                placeholder="Enter PIN"
                value={draftApiPin}
                onChange={(e) => setDraftApiPin(e.target.value)}
                className="h-8 w-full sm:w-40"
              />
              <Button type="submit" size="sm" disabled={syncing} className="h-8">
                {syncing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  "Unlock"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {syncError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive animate-fade-in">
          {syncError}
        </div>
      )}

      {/* Desktop / Tablet Top Tabs (mobile uses fixed bottom tab bar) */}
      <Tabs value={activeTab} onValueChange={onActiveTabChange}>
        <TabsList className="hidden md:inline-flex">
          <TabsTrigger value="overview" className="px-3 text-sm">
            Overview
          </TabsTrigger>
          <TabsTrigger value="batches" className="px-3 text-sm">
            Batches ({batches.length})
          </TabsTrigger>
          <TabsTrigger value="daily" className="px-3 text-sm">
            Daily
          </TabsTrigger>
          <TabsTrigger value="transactions" className="px-3 text-sm">
            Ledger ({filteredTransactions.length})
          </TabsTrigger>
          <TabsTrigger value="settings" className="px-3 text-sm">
            Sync
          </TabsTrigger>
        </TabsList>

        {/* OVERVIEW */}
        <TabsContent
          value="overview"
          className="mt-4 space-y-5 animate-fade-in"
        >
          <KpiCards
            totals={filteredAnalytics.totals}
            config={payload.config}
            operatingDays={filteredAnalytics.dailySummary.length}
            loading={initialLoading}
          />

          <ChartsPanel
            dailySummary={filteredAnalytics.dailySummary}
            config={payload.config}
            loading={initialLoading}
          />

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold">
                Recent Days
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => onActiveTabChange("daily")}
              >
                All ({filteredAnalytics.dailySummary.length})
              </Button>
            </CardHeader>
            <CardContent>
              {initialLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : filteredAnalytics.dailySummary.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No daily records yet
                </p>
              ) : (
                <>
                  {/* Mobile Recent Cards */}
                  <div className="space-y-2 sm:hidden">
                    {[...filteredAnalytics.dailySummary]
                      .reverse()
                      .slice(0, 5)
                      .map((row) => (
                        <div
                          key={row.date}
                          className="rounded-lg border border-border/70 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold tabular-nums">
                              {row.date}
                            </span>
                            <span
                              className={`font-bold tabular-nums ${
                                row.netAmount < 0
                                  ? "text-rose-600"
                                  : "text-emerald-600 dark:text-emerald-400"
                              }`}
                            >
                              {formatPHP(row.netAmount)}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                            <span>Sales {formatPHP(row.salesAmount)}</span>
                            <span>{formatNumber(row.gallonCount, 0)} gal</span>
                            <span>SPC {formatPHP(row.spcShare)}</span>
                          </div>
                        </div>
                      ))}
                  </div>

                  {/* Desktop Recent Table */}
                  <div className="hidden overflow-x-auto sm:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Sales</TableHead>
                          <TableHead className="text-right">Exp.</TableHead>
                          <TableHead className="text-right">Gal</TableHead>
                          <TableHead className="text-right">Net</TableHead>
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
                          .slice(0, 5)
                          .map((row) => (
                            <TableRow key={row.date}>
                              <TableCell className="font-medium tabular-nums">
                                {row.date}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatPHP(row.salesAmount)}
                              </TableCell>
                              <TableCell className="text-right text-rose-600 tabular-nums dark:text-rose-400">
                                {formatPHP(row.gallonExpense)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatNumber(row.gallonCount, 0)}
                              </TableCell>
                              <TableCell
                                className={`text-right font-semibold tabular-nums ${
                                  row.netAmount < 0
                                    ? "text-rose-600"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {formatPHP(row.netAmount)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatPHP(row.spcShare)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatPHP(row.partnerShare)}
                              </TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* BATCH PAYOUTS */}
        <TabsContent value="batches" className="mt-4">
          <BatchPayouts
            batches={batches}
            transactions={payload.transactions}
            config={payload.config}
            loading={initialLoading}
            onCreateBatch={handleCreateBatch}
            onUpdatePayment={handleUpdateBatchPayment}
            onDeleteBatch={handleDeleteBatch}
          />
        </TabsContent>

        {/* DAILY SUMMARY */}
        <TabsContent value="daily" className="mt-4 animate-fade-in">
          <Card>
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-sm font-semibold">
                Daily Summary &amp; Shares
              </CardTitle>
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search date or note..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {initialLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : searchedDailySummary.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No matching daily records
                </p>
              ) : (
                <>
                  {/* Mobile Daily Cards */}
                  <div className="space-y-2.5 sm:hidden">
                    {paginatedDailySummary.map((row) => (
                      <div
                        key={row.date}
                        className="rounded-lg border border-border/80 p-3 text-xs transition-colors hover:bg-muted/30"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold tabular-nums">
                            {row.date}
                          </span>
                          <span
                            className={`font-bold tabular-nums ${
                              row.netAmount < 0
                                ? "text-rose-600"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            Net {formatPHP(row.netAmount)}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                          <div>
                            <span className="block text-muted-foreground">
                              Sales
                            </span>
                            <span className="font-medium">
                              {formatPHP(row.salesAmount)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-muted-foreground">
                              Expense
                            </span>
                            <span className="font-medium text-rose-600 dark:text-rose-400">
                              {formatPHP(row.gallonExpense)} (
                              {formatNumber(row.gallonCount, 0)}g)
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="block text-muted-foreground">
                              SPC / {payload.config.partnerName.split(" ")[0]}
                            </span>
                            <span className="font-medium">
                              {formatPHP(row.spcShare)} /{" "}
                              {formatPHP(row.partnerShare)}
                            </span>
                          </div>
                        </div>
                        {row.notes && (
                          <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
                            {row.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop Daily Table */}
                  <div className="hidden overflow-x-auto sm:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Sales</TableHead>
                          <TableHead className="text-right">Exp.</TableHead>
                          <TableHead className="text-right">Gal</TableHead>
                          <TableHead className="text-right">Net</TableHead>
                          <TableHead className="text-right">
                            SPC ({spcPct}%)
                          </TableHead>
                          <TableHead className="text-right">
                            {payload.config.partnerName} ({partnerPct}%)
                          </TableHead>
                          <TableHead>Notes</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedDailySummary.map((row) => (
                          <TableRow key={row.date}>
                            <TableCell className="font-medium whitespace-nowrap tabular-nums">
                              {row.date}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatPHP(row.salesAmount)}
                            </TableCell>
                            <TableCell className="text-right text-rose-600 tabular-nums dark:text-rose-400">
                              {formatPHP(row.gallonExpense)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatNumber(row.gallonCount, 0)}
                            </TableCell>
                            <TableCell
                              className={`text-right font-semibold tabular-nums ${
                                row.netAmount < 0
                                  ? "text-rose-600"
                                  : "text-emerald-600 dark:text-emerald-400"
                              }`}
                            >
                              {formatPHP(row.netAmount)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatPHP(row.spcShare)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatPHP(row.partnerShare)}
                            </TableCell>
                            <TableCell className="max-w-[180px] truncate text-xs text-muted-foreground">
                              {row.notes || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow className="font-bold tabular-nums">
                          <TableCell>Total</TableCell>
                          <TableCell className="text-right">
                            {formatPHP(filteredAnalytics.totals.totalSales)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPHP(filteredAnalytics.totals.gallonExpense)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumber(
                              filteredAnalytics.totals.gallonsSold,
                              0
                            )}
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

                  <PaginationControls
                    currentPage={dailyPage}
                    totalItems={searchedDailySummary.length}
                    pageSize={dailyPageSize}
                    onPageChange={setDailyPage}
                    onPageSizeChange={(size) => {
                      setDailyPageSize(size);
                      setDailyPage(1);
                    }}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TRANSACTIONS LEDGER */}
        <TabsContent value="transactions" className="mt-4 animate-fade-in">
          <Card>
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-sm font-semibold">Ledger</CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-52 sm:flex-none">
                  <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Select
                  value={typeFilter}
                  onValueChange={(v) => v && setTypeFilter(v)}
                >
                  <SelectTrigger className="h-8 w-[115px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="income">Income</SelectItem>
                    <SelectItem value="expense">Expense</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {initialLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-11 w-full" />
                  ))}
                </div>
              ) : filteredTransactions.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No matching transactions
                </p>
              ) : (
                <>
                  {/* Mobile Ledger Cards */}
                  <div className="space-y-2 sm:hidden">
                    {paginatedTransactions.map((tx) => {
                      const isIncome = tx.type.toLowerCase().includes("income");
                      const isDel = deletingRow === tx.rowIndex;
                      return (
                        <div
                          key={`${tx.rowIndex}-${tx.time}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/80 p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold tabular-nums">
                                {formatDateOnlyDisplay(tx.time)}
                              </span>
                              <Badge
                                variant="secondary"
                                className="h-4 px-1.5 text-[10px]"
                              >
                                {tx.category}
                              </Badge>
                              <span className="text-[11px] text-muted-foreground">
                                {tx.account}
                              </span>
                            </div>
                            {tx.notes && (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {tx.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-bold tabular-nums ${
                                isIncome
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {isIncome ? "+" : "-"}
                              {formatPHP(tx.amount)}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Edit"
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
                              aria-label="Delete"
                              disabled={isDel}
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => void handleDeleteTransaction(tx)}
                            >
                              {isDel ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="size-3.5" />
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Ledger Table */}
                  <div className="hidden overflow-x-auto sm:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Account</TableHead>
                          <TableHead>Notes</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedTransactions.map((tx) => {
                          const isIncome = tx.type
                            .toLowerCase()
                            .includes("income");
                          const isDel = deletingRow === tx.rowIndex;
                          return (
                            <TableRow key={`${tx.rowIndex}-${tx.time}`}>
                              <TableCell className="whitespace-nowrap text-xs font-medium tabular-nums">
                                {formatDateOnlyDisplay(tx.time)}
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
                                  {isIncome ? "Income" : "Expense"}
                                </Badge>
                              </TableCell>
                              <TableCell
                                className={`text-right font-semibold tabular-nums ${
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
                              <TableCell className="max-w-[180px] truncate text-xs text-muted-foreground">
                                {tx.notes || "—"}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Edit"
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
                                    aria-label="Delete"
                                    disabled={isDel}
                                    className="text-muted-foreground hover:text-destructive"
                                    onClick={() =>
                                      void handleDeleteTransaction(tx)
                                    }
                                  >
                                    {isDel ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="size-3.5" />
                                    )}
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  <PaginationControls
                    currentPage={txPage}
                    totalItems={filteredTransactions.length}
                    pageSize={txPageSize}
                    pageSizeOptions={[15, 30, 50]}
                    onPageChange={setTxPage}
                    onPageSizeChange={(size) => {
                      setTxPageSize(size);
                      setTxPage(1);
                    }}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SYNC SETTINGS */}
        <TabsContent value="settings" className="mt-4 animate-fade-in">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">
                  Apps Script Connection
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="apps-script-url">Web App URL</Label>
                  <Input
                    id="apps-script-url"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={draftApiUrl}
                    onChange={(e) => setDraftApiUrl(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="apps-script-pin"
                    className="flex items-center gap-1.5"
                  >
                    <ShieldCheck className="size-3.5 text-emerald-600" />
                    Access PIN
                  </Label>
                  <Input
                    id="apps-script-pin"
                    type="password"
                    placeholder="API_PIN"
                    value={draftApiPin}
                    onChange={(e) => setDraftApiPin(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleTestConnection()}
                  >
                    Test
                  </Button>
                  <Button
                    size="sm"
                    disabled={syncing}
                    onClick={() => void handleSaveApiUrl()}
                    className="gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
                  >
                    {syncing && <Loader2 className="size-3.5 animate-spin" />}
                    Save &amp; Sync
                  </Button>
                </div>

                {healthMessage && (
                  <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs">
                    <CheckCircle2 className="size-3.5 shrink-0 text-sky-600" />
                    <span className="truncate">{healthMessage}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Terminal className="size-4" />
                  Clasp Commands
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-100">
{`npm run clasp:login
npm run clasp:push
npm run clasp:deploy
npm run clasp:open`}
                </pre>
                <p className="text-muted-foreground">
                  Set <code className="font-mono">API_PIN</code> in Apps Script
                  Project Settings &rarr; Script Properties.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Responsive Add / Edit Transaction Dialog / Bottom Sheet */}
      <TransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingTransaction={editingTx}
        onSubmit={handleSaveTransaction}
        onSubmitBulk={handleSaveTransactionsBulk}
      />
    </div>

      {/* Mobile Fixed Bottom Tab Bar (< md) */}
      <nav
        aria-label="Water Vendo navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-md md:hidden"
      >
        <div className="grid h-15 grid-cols-5">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onActiveTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors active:scale-95 ${
                  isActive
                    ? "text-sky-600 dark:text-sky-400"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-sky-600 dark:bg-sky-400" />
                )}
                <span className="relative">
                  <Icon
                    className={`size-5 transition-transform duration-150 ${
                      isActive ? "scale-105" : ""
                    }`}
                  />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1 -right-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-sky-600 px-1 text-[9px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Lightweight Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed right-4 bottom-20 left-4 z-50 flex justify-center md:bottom-4 md:left-auto">
          <div className="flex items-center gap-2 rounded-full border border-border bg-foreground px-4 py-2 text-xs font-medium text-background shadow-lg animate-fade-in">
            <CheckCircle2 className="size-3.5 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </>
  );
}
