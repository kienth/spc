"use client";

import { useMemo, useState } from "react";
import {
  CalendarRange,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Layers,
  Loader2,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaginationControls } from "@/components/ui/pagination-controls";
import {
  ResponsiveModal,
  ResponsiveModalFooter,
} from "@/components/ui/responsive-modal";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  computeBatchMetrics,
  formatDateOnlyDisplay,
  formatNumber,
  formatPHP,
  formatShortDateRange,
} from "@/lib/water-vendo";
import type {
  PayoutBatch,
  PayoutBatchFormInput,
  WaterVendoConfig,
  WaterVendoTransaction,
} from "@/types/business";

interface BatchPayoutsProps {
  batches: PayoutBatch[];
  transactions: WaterVendoTransaction[];
  config: WaterVendoConfig;
  loading?: boolean;
  onCreateBatch: (input: PayoutBatchFormInput) => Promise<void>;
  onUpdatePayment: (
    batchId: string,
    updates: { spcPaid?: boolean; partnerPaid?: boolean; markAllPaid?: boolean }
  ) => Promise<void>;
  onDeleteBatch: (batchId: string) => Promise<void>;
}

export function BatchPayouts({
  batches,
  transactions,
  config,
  loading = false,
  onCreateBatch,
  onUpdatePayment,
  onDeleteBatch,
}: BatchPayoutsProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [startDate, setStartDate] = useState("2026-11-29");
  const [endDate, setEndDate] = useState("2026-12-13");
  const [customName, setCustomName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyBatchId, setBusyBatchId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const spcPct = Math.round(config.spcShareRate * 100);
  const partnerPct = Math.round(config.partnerShareRate * 100);

  const enrichedBatches = useMemo(() => {
    return [...batches]
      .sort((a, b) => b.endDate.localeCompare(a.endDate))
      .map((batch) => {
        const metrics = computeBatchMetrics(
          transactions,
          batch.startDate,
          batch.endDate,
          config
        );
        const status =
          batch.spcPaid && batch.partnerPaid
            ? "paid"
            : batch.spcPaid || batch.partnerPaid
              ? "partial"
              : "unpaid";
        return { batch, metrics, status };
      });
  }, [batches, transactions, config]);

  const paginatedBatches = useMemo(() => {
    const start = (page - 1) * pageSize;
    return enrichedBatches.slice(start, start + pageSize);
  }, [enrichedBatches, page, pageSize]);

  const summary = useMemo(() => {
    let pendingSpc = 0;
    let pendingPartner = 0;
    let settledCount = 0;

    for (const item of enrichedBatches) {
      if (!item.batch.spcPaid) {
        pendingSpc += item.metrics.totals.spcShare;
      }
      if (!item.batch.partnerPaid) {
        pendingPartner += item.metrics.totals.partnerShare;
      }
      if (item.status === "paid") {
        settledCount += 1;
      }
    }

    return {
      totalBatches: enrichedBatches.length,
      settledCount,
      pendingSpc: Number(pendingSpc.toFixed(2)),
      pendingPartner: Number(pendingPartner.toFixed(2)),
    };
  }, [enrichedBatches]);

  const livePreview = useMemo(() => {
    if (!startDate || !endDate || startDate > endDate) return null;
    return computeBatchMetrics(transactions, startDate, endDate, config);
  }, [transactions, startDate, endDate, config]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!startDate || !endDate) {
      setFormError("Select both start and end dates.");
      return;
    }
    if (startDate > endDate) {
      setFormError("Start date must be before end date.");
      return;
    }

    setSaving(true);
    try {
      await onCreateBatch({
        name: customName.trim() || formatShortDateRange(startDate, endDate),
        startDate,
        endDate,
        notes: notes.trim(),
      });
      setCustomName("");
      setNotes("");
      setPage(1);
      setCreateOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create");
    } finally {
      setSaving(false);
    }
  }

  async function handlePaymentAction(
    batchId: string,
    updates: { spcPaid?: boolean; partnerPaid?: boolean; markAllPaid?: boolean }
  ) {
    setBusyBatchId(batchId);
    try {
      await onUpdatePayment(batchId, updates);
    } finally {
      setBusyBatchId(null);
    }
  }

  async function handleDelete(batch: PayoutBatch) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete batch "${batch.name}"?`)
    ) {
      return;
    }
    setBusyBatchId(batch.id);
    try {
      await onDeleteBatch(batch.id);
    } finally {
      setBusyBatchId(null);
    }
  }

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  if (loading && batches.length === 0) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-7 w-28" />
            </Card>
          ))}
        </div>
        <Card className="p-5 space-y-4">
          <Skeleton className="h-5 w-48" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="gap-1.5 py-3.5 transition-all duration-200 hover:border-foreground/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Batches
            </CardTitle>
            <Layers className="size-4 text-sky-600" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-xl font-bold tabular-nums sm:text-2xl">
              {summary.totalBatches}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {summary.settledCount} settled
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-3.5 transition-all duration-200 hover:border-foreground/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Due · SPC
            </CardTitle>
            <Send className="size-4 text-indigo-600" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-xl font-bold text-indigo-600 tabular-nums sm:text-2xl dark:text-indigo-400">
              {formatPHP(summary.pendingSpc)}
            </div>
            <p className="text-[11px] text-muted-foreground">{spcPct}% share</p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-3.5 transition-all duration-200 hover:border-foreground/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
            <CardTitle className="truncate text-xs font-medium text-muted-foreground">
              Due · {config.partnerName}
            </CardTitle>
            <Send className="size-4 shrink-0 text-amber-600" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-xl font-bold text-amber-600 tabular-nums sm:text-2xl dark:text-amber-400">
              {formatPHP(summary.pendingPartner)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {partnerPct}% share
            </p>
          </CardContent>
        </Card>

        <Card className="flex items-center justify-center py-3.5">
          <CardContent className="w-full px-4">
            <Button
              onClick={() => setCreateOpen(true)}
              className="w-full gap-1.5 bg-sky-600 text-white transition-transform hover:bg-sky-700 active:scale-[0.98]"
            >
              <Plus className="size-4" />
              New Batch
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Batch Cards */}
      {enrichedBatches.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <CalendarRange className="size-9 text-muted-foreground/50" />
            <p className="mt-2.5 text-sm font-semibold">No payout batches</p>
            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="mt-3 gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
            >
              <Plus className="size-4" />
              Create Batch
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {paginatedBatches.map(({ batch, metrics, status }) => {
            const isBusy = busyBatchId === batch.id;
            const isExpanded = Boolean(expandedIds[batch.id]);
            const { totals, dailySummary } = metrics;

            return (
              <Card
                key={batch.id}
                className="overflow-hidden transition-all duration-200 hover:border-foreground/20"
              >
                <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{batch.name}</CardTitle>
                      {status === "paid" && (
                        <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                          <CheckCheck className="size-3" />
                          Paid
                        </Badge>
                      )}
                      {status === "partial" && (
                        <Badge
                          variant="secondary"
                          className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        >
                          <Clock className="size-3" />
                          Partial
                        </Badge>
                      )}
                      {status === "unpaid" && (
                        <Badge variant="outline" className="gap-1">
                          <Circle className="size-2" />
                          Unpaid
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {batch.startDate} → {batch.endDate}
                      </span>
                      <span>·</span>
                      <span>{dailySummary.length}d</span>
                      {batch.notes && (
                        <>
                          <span>·</span>
                          <span className="truncate">{batch.notes}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {status !== "paid" && (
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          void handlePaymentAction(batch.id, {
                            markAllPaid: true,
                          })
                        }
                        className="h-8 gap-1.5 bg-emerald-600 text-xs text-white transition-transform hover:bg-emerald-700 active:scale-[0.98]"
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCheck className="size-3.5" />
                        )}
                        Settle All
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleExpand(batch.id)}
                      className="h-8 gap-1 text-xs"
                    >
                      Days ({dailySummary.length})
                      {isExpanded ? (
                        <ChevronUp className="size-3.5" />
                      ) : (
                        <ChevronDown className="size-3.5" />
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={isBusy}
                      aria-label="Delete batch"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => void handleDelete(batch)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3.5">
                  {/* Financial Metrics */}
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-4">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Sales</p>
                      <p className="text-sm font-bold tabular-nums sm:text-base">
                        {formatPHP(totals.totalSales)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Expense
                      </p>
                      <p className="text-sm font-bold text-rose-600 tabular-nums sm:text-base dark:text-rose-400">
                        {formatPHP(totals.gallonExpense + totals.otherExpense)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Gallons
                      </p>
                      <p className="text-sm font-bold tabular-nums sm:text-base">
                        {formatNumber(totals.gallonsSold, 0)} gal
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Net</p>
                      <p className="text-sm font-bold text-emerald-600 tabular-nums sm:text-base dark:text-emerald-400">
                        {formatPHP(totals.netProfit)}
                      </p>
                    </div>
                  </div>

                  {/* Payout Triggers */}
                  <div className="grid gap-3 md:grid-cols-2">
                    <div
                      className={`flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors duration-200 ${
                        batch.spcPaid
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-indigo-500/25 bg-indigo-500/5"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          SPC ({spcPct}%)
                        </p>
                        <p className="text-lg font-bold tracking-tight text-indigo-700 tabular-nums sm:text-xl dark:text-indigo-300">
                          {formatPHP(totals.spcShare)}
                        </p>
                        {batch.spcPaid && batch.spcPaidAt && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            Paid · {formatDateOnlyDisplay(batch.spcPaidAt)}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant={batch.spcPaid ? "outline" : "default"}
                        disabled={isBusy}
                        onClick={() =>
                          void handlePaymentAction(batch.id, {
                            spcPaid: !batch.spcPaid,
                          })
                        }
                        className={
                          batch.spcPaid
                            ? "shrink-0 gap-1.5 border-emerald-600/40 text-xs text-emerald-700 dark:text-emerald-300"
                            : "shrink-0 gap-1.5 bg-indigo-600 text-xs text-white hover:bg-indigo-700"
                        }
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="size-3.5" />
                        )}
                        {batch.spcPaid ? "Paid" : "Mark Paid"}
                      </Button>
                    </div>

                    <div
                      className={`flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors duration-200 ${
                        batch.partnerPaid
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-amber-500/25 bg-amber-500/5"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-medium text-muted-foreground">
                          {config.partnerName} ({partnerPct}%)
                        </p>
                        <p className="text-lg font-bold tracking-tight text-amber-700 tabular-nums sm:text-xl dark:text-amber-300">
                          {formatPHP(totals.partnerShare)}
                        </p>
                        {batch.partnerPaid && batch.partnerPaidAt && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            Paid · {formatDateOnlyDisplay(batch.partnerPaidAt)}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant={batch.partnerPaid ? "outline" : "default"}
                        disabled={isBusy}
                        onClick={() =>
                          void handlePaymentAction(batch.id, {
                            partnerPaid: !batch.partnerPaid,
                          })
                        }
                        className={
                          batch.partnerPaid
                            ? "shrink-0 gap-1.5 border-emerald-600/40 text-xs text-emerald-700 dark:text-emerald-300"
                            : "shrink-0 gap-1.5 bg-amber-600 text-xs text-white hover:bg-amber-700"
                        }
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="size-3.5" />
                        )}
                        {batch.partnerPaid ? "Paid" : "Mark Paid"}
                      </Button>
                    </div>
                  </div>

                  {/* Expandable Breakdown */}
                  {isExpanded && (
                    <div className="animate-fade-in">
                      {/* Mobile Card Breakdown */}
                      <div className="space-y-2 sm:hidden">
                        {dailySummary.length === 0 ? (
                          <p className="py-4 text-center text-xs text-muted-foreground">
                            No entries in range.
                          </p>
                        ) : (
                          dailySummary.map((row) => (
                            <div
                              key={row.date}
                              className="rounded-lg border border-border/70 bg-muted/20 p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between font-medium">
                                <span>{row.date}</span>
                                <span className="text-emerald-600 tabular-nums dark:text-emerald-400">
                                  Net {formatPHP(row.netAmount)}
                                </span>
                              </div>
                              <div className="mt-1.5 grid grid-cols-3 gap-1 text-[11px] text-muted-foreground tabular-nums">
                                <span>Sales {formatPHP(row.salesAmount)}</span>
                                <span>{formatNumber(row.gallonCount, 0)} gal</span>
                                <span className="text-right">
                                  SPC {formatPHP(row.spcShare)}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Desktop Table Breakdown */}
                      <div className="hidden overflow-x-auto rounded-lg border border-border sm:block">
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
                                {config.partnerName} ({partnerPct}%)
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {dailySummary.length === 0 ? (
                              <TableRow>
                                <TableCell
                                  colSpan={7}
                                  className="py-6 text-center text-xs text-muted-foreground"
                                >
                                  No entries in range.
                                </TableCell>
                              </TableRow>
                            ) : (
                              dailySummary.map((row) => (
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
                                  <TableCell className="text-right font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                                    {formatPHP(row.netAmount)}
                                  </TableCell>
                                  <TableCell className="text-right tabular-nums">
                                    {formatPHP(row.spcShare)}
                                  </TableCell>
                                  <TableCell className="text-right tabular-nums">
                                    {formatPHP(row.partnerShare)}
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          <PaginationControls
            currentPage={page}
            totalItems={enrichedBatches.length}
            pageSize={pageSize}
            pageSizeOptions={[5, 10, 20]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* Responsive Create Batch Modal / Bottom Sheet */}
      <ResponsiveModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New Payout Batch"
        className="sm:max-w-lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="batch-start">Start Date</Label>
              <Input
                id="batch-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="batch-end">End Date</Label>
              <Input
                id="batch-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="batch-name">Label</Label>
              <Input
                id="batch-name"
                placeholder={
                  startDate && endDate
                    ? formatShortDateRange(startDate, endDate)
                    : "Auto from dates"
                }
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="batch-notes">Notes</Label>
              <Input
                id="batch-notes"
                placeholder="Optional note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {livePreview && (
            <div className="rounded-lg border border-sky-500/25 bg-sky-500/5 p-3 text-xs">
              <p className="font-semibold text-sky-700 dark:text-sky-300">
                Preview · {livePreview.dailySummary.length} days
              </p>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 tabular-nums sm:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Sales </span>
                  <strong>{formatPHP(livePreview.totals.totalSales)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Exp </span>
                  <strong>{formatPHP(livePreview.totals.gallonExpense)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Gal </span>
                  <strong>
                    {formatNumber(livePreview.totals.gallonsSold, 0)}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Net </span>
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {formatPHP(livePreview.totals.netProfit)}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground">SPC </span>
                  <strong className="text-indigo-600 dark:text-indigo-400">
                    {formatPHP(livePreview.totals.spcShare)}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {config.partnerName}{" "}
                  </span>
                  <strong className="text-amber-600 dark:text-amber-400">
                    {formatPHP(livePreview.totals.partnerShare)}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {formError && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          )}

          <ResponsiveModalFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
            >
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              {saving ? "Creating..." : "Create"}
            </Button>
          </ResponsiveModalFooter>
        </form>
      </ResponsiveModal>
    </div>
  );
}
