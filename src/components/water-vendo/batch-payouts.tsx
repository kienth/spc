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
  Plus,
  Send,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  isLiveConnected: boolean;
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
  isLiveConnected,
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
      setFormError("Please select both start and end dates.");
      return;
    }
    if (startDate > endDate) {
      setFormError("Start date cannot be after end date.");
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
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to create payout batch"
      );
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
      !window.confirm(`Delete payout batch "${batch.name}"?`)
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

  return (
    <div className="space-y-6">
      {/* Top Payout Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="gap-2 py-4">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Batches
            </CardTitle>
            <Layers className="size-4 text-sky-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.totalBatches}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.settledCount} fully settled
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2 py-4">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending to SPC ({spcPct}%)
            </CardTitle>
            <Send className="size-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
              {formatPHP(summary.pendingSpc)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Unpaid SPC shares across batches
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2 py-4">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending to {config.partnerName} ({partnerPct}%)
            </CardTitle>
            <Send className="size-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatPHP(summary.pendingPartner)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Unpaid partner shares across batches
            </p>
          </CardContent>
        </Card>

        <Card className="flex flex-col justify-between gap-2 py-4">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              New Payout Cut-Off
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => setCreateOpen(true)}
              className="w-full gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
            >
              <Plus className="size-4" />
              Create Batch Group
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Batch Cards */}
      {enrichedBatches.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <CalendarRange className="size-10 text-muted-foreground/60" />
            <h3 className="mt-3 text-base font-semibold">
              No payout batches yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Group any date range (for example, Nov 29 – Dec 13) to calculate
              total sales, gallon count, net profit, and exact shares to send to
              SPC and {config.partnerName}.
            </p>
            <Button
              onClick={() => setCreateOpen(true)}
              className="mt-4 gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
            >
              <Plus className="size-4" />
              Create First Batch
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {enrichedBatches.map(({ batch, metrics, status }) => {
            const isBusy = busyBatchId === batch.id;
            const isExpanded = Boolean(expandedIds[batch.id]);
            const { totals, dailySummary } = metrics;

            return (
              <Card key={batch.id} className="overflow-hidden">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{batch.name}</CardTitle>
                      {status === "paid" && (
                        <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                          <CheckCheck className="size-3" />
                          Both Shares Paid
                        </Badge>
                      )}
                      {status === "partial" && (
                        <Badge
                          variant="secondary"
                          className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        >
                          <Clock className="size-3" />
                          Partially Paid
                        </Badge>
                      )}
                      {status === "unpaid" && (
                        <Badge variant="outline" className="gap-1">
                          <Circle className="size-2.5" />
                          Unpaid
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1">
                        <CalendarRange className="size-3.5" />
                        {batch.startDate} to {batch.endDate}
                      </span>
                      <span>•</span>
                      <span>{dailySummary.length} operating days</span>
                      {batch.notes && (
                        <>
                          <span>•</span>
                          <span>{batch.notes}</span>
                        </>
                      )}
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {status !== "paid" && (
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          void handlePaymentAction(batch.id, {
                            markAllPaid: true,
                          })
                        }
                        className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <CheckCheck className="size-4" />
                        Mark Both Paid
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleExpand(batch.id)}
                      className="gap-1"
                    >
                      {isExpanded ? (
                        <>
                          Hide Days <ChevronUp className="size-3.5" />
                        </>
                      ) : (
                        <>
                          View Days ({dailySummary.length}){" "}
                          <ChevronDown className="size-3.5" />
                        </>
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={isBusy}
                      title="Delete batch"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void handleDelete(batch)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Batch Financial Breakdown */}
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-4">
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Total Sales
                      </p>
                      <p className="text-base font-bold">
                        {formatPHP(totals.totalSales)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Gallon Expense
                      </p>
                      <p className="text-base font-bold text-rose-600 dark:text-rose-400">
                        {formatPHP(totals.gallonExpense + totals.otherExpense)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Gallons Sold
                      </p>
                      <p className="text-base font-bold">
                        {formatNumber(totals.gallonsSold, 0)} gal
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Net Profit
                      </p>
                      <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                        {formatPHP(totals.netProfit)}
                      </p>
                    </div>
                  </div>

                  {/* Payout Triggers for SPC & Ante Che2x */}
                  <div className="grid gap-3 md:grid-cols-2">
                    {/* SPC Share Trigger */}
                    <div
                      className={`flex items-center justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                        batch.spcPaid
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-indigo-500/25 bg-indigo-500/5"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Send to SPC ({spcPct}%)
                        </p>
                        <p className="text-xl font-bold tracking-tight text-indigo-700 dark:text-indigo-300">
                          {formatPHP(totals.spcShare)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {batch.spcPaid
                            ? `Paid${batch.spcPaidAt ? ` • ${batch.spcPaidAt}` : ""}`
                            : "Awaiting payout transfer"}
                        </p>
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
                            ? "gap-1.5 border-emerald-600/40 text-emerald-700 dark:text-emerald-300"
                            : "gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700"
                        }
                      >
                        <CheckCircle2 className="size-4" />
                        {batch.spcPaid ? "Paid (Undo)" : "Mark Paid"}
                      </Button>
                    </div>

                    {/* Partner Share Trigger */}
                    <div
                      className={`flex items-center justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                        batch.partnerPaid
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-amber-500/25 bg-amber-500/5"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Send to {config.partnerName} ({partnerPct}%)
                        </p>
                        <p className="text-xl font-bold tracking-tight text-amber-700 dark:text-amber-300">
                          {formatPHP(totals.partnerShare)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {batch.partnerPaid
                            ? `Paid${
                                batch.partnerPaidAt
                                  ? ` • ${batch.partnerPaidAt}`
                                  : ""
                              }`
                            : "Awaiting payout transfer"}
                        </p>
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
                            ? "gap-1.5 border-emerald-600/40 text-emerald-700 dark:text-emerald-300"
                            : "gap-1.5 bg-amber-600 text-white hover:bg-amber-700"
                        }
                      >
                        <CheckCircle2 className="size-4" />
                        {batch.partnerPaid ? "Paid (Undo)" : "Mark Paid"}
                      </Button>
                    </div>
                  </div>

                  {/* Expandable Daily Breakdown */}
                  {isExpanded && (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Sales</TableHead>
                            <TableHead className="text-right">
                              Gallon Exp.
                            </TableHead>
                            <TableHead className="text-right">
                              Gallons
                            </TableHead>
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
                                No transactions recorded inside this date range.
                              </TableCell>
                            </TableRow>
                          ) : (
                            dailySummary.map((row) => (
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
                                <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                                  {formatPHP(row.netAmount)}
                                </TableCell>
                                <TableCell className="text-right">
                                  {formatPHP(row.spcShare)}
                                </TableCell>
                                <TableCell className="text-right">
                                  {formatPHP(row.partnerShare)}
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Batch Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Payout Batch Group</DialogTitle>
            <DialogDescription>
              Select a date range to calculate total sales, gallons, net profit,
              and exact payout amounts for SPC and {config.partnerName}.{" "}
              {isLiveConnected
                ? "Saved to the Payout Batches tab in Google Sheets."
                : "Saved locally until Apps Script is connected."}
            </DialogDescription>
          </DialogHeader>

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

            <div className="space-y-1.5">
              <Label htmlFor="batch-name">Batch Label (optional)</Label>
              <Input
                id="batch-name"
                placeholder={
                  startDate && endDate
                    ? formatShortDateRange(startDate, endDate)
                    : "e.g. Nov 29 – Dec 13, 2026"
                }
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="batch-notes">Notes (optional)</Label>
              <Input
                id="batch-notes"
                placeholder="e.g. Bi-weekly remittance"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Live Calculation Preview */}
            {livePreview && (
              <div className="rounded-lg border border-sky-500/25 bg-sky-500/5 p-3.5 text-xs">
                <p className="font-semibold text-sky-700 dark:text-sky-300">
                  Live Batch Preview ({livePreview.dailySummary.length}{" "}
                  operating days • {livePreview.transactionCount} entries)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Sales:</span>{" "}
                    <strong className="font-semibold">
                      {formatPHP(livePreview.totals.totalSales)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Gallon Exp:</span>{" "}
                    <strong className="font-semibold">
                      {formatPHP(livePreview.totals.gallonExpense)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Gallons:</span>{" "}
                    <strong className="font-semibold">
                      {formatNumber(livePreview.totals.gallonsSold, 0)} gal
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Net Profit:</span>{" "}
                    <strong className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatPHP(livePreview.totals.netProfit)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      SPC ({spcPct}%):
                    </span>{" "}
                    <strong className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {formatPHP(livePreview.totals.spcShare)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      {config.partnerName} ({partnerPct}%):
                    </span>{" "}
                    <strong className="font-semibold text-amber-600 dark:text-amber-400">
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

            <DialogFooter>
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
                className="bg-sky-600 text-white hover:bg-sky-700"
              >
                {saving ? "Creating..." : "Create Batch"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
