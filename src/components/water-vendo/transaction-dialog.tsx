"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveModal,
  ResponsiveModalFooter,
} from "@/components/ui/responsive-modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPHP, formatSheetTimestamp } from "@/lib/water-vendo";
import type {
  TransactionFormInput,
  TransactionType,
  WaterVendoTransaction,
} from "@/types/business";

interface TransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTransaction: WaterVendoTransaction | null;
  onSubmit: (data: TransactionFormInput, rowIndex?: number) => Promise<void>;
  onSubmitBulk?: (items: TransactionFormInput[]) => Promise<void>;
}

interface BulkRow {
  id: string;
  date: string;
  amount: string;
  notes: string;
}

function toDateInputValue(timeStr?: string): string {
  const date = timeStr ? new Date(timeStr) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = safe.getFullYear();
  const mm = String(safe.getMonth() + 1).padStart(2, "0");
  const dd = String(safe.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function addDaysToIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return toDateInputValue();
  const next = new Date(y, m - 1, d + days);
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, "0");
  const dd = String(next.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date(NaN);
}

function createInitialBulkRows(): BulkRow[] {
  const today = toDateInputValue();
  return [
    { id: `r-${Date.now()}-1`, date: today, amount: "", notes: "" },
    { id: `r-${Date.now()}-2`, date: today, amount: "", notes: "" },
    { id: `r-${Date.now()}-3`, date: today, amount: "", notes: "" },
  ];
}

export function TransactionDialog({
  open,
  onOpenChange,
  editingTransaction,
  onSubmit,
  onSubmitBulk,
}: TransactionDialogProps) {
  const [mode, setMode] = useState<"single" | "bulk">("single");

  // Shared fields (used by both Single and Bulk)
  const [type, setType] = useState<TransactionType>("(+) Income");
  const [category, setCategory] = useState("Sale");
  const [account, setAccount] = useState("Cash");

  // Single mode fields
  const [dateValue, setDateValue] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const notesInputRef = useRef<HTMLInputElement>(null);

  // Bulk mode rows
  const [bulkRows, setBulkRows] = useState<BulkRow[]>(createInitialBulkRows);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTransaction) {
      setMode("single");
      setDateValue(toDateInputValue(editingTransaction.time));
      setType(
        editingTransaction.type.includes("Expense")
          ? "(-) Expense"
          : "(+) Income"
      );
      setAmount(String(editingTransaction.amount));
      setCategory(editingTransaction.category || "Sale");
      setAccount(editingTransaction.account || "Cash");
      setNotes(editingTransaction.notes || "");
    } else {
      setDateValue(toDateInputValue());
      setType("(+) Income");
      setAmount("");
      setCategory("Sale");
      setAccount("Cash");
      setNotes("");
      setBulkRows(createInitialBulkRows());
    }
  }, [open, editingTransaction]);

  function handleTypeChange(next: string | null) {
    if (!next) return;
    const nextType = next as TransactionType;
    setType(nextType);
    if (!editingTransaction) {
      setCategory(nextType === "(+) Income" ? "Sale" : "Galloon");
    }
  }

  function addBulkRow() {
    setBulkRows((prev) => {
      const lastDate = prev[prev.length - 1]?.date || toDateInputValue();
      return [
        ...prev,
        {
          id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: addDaysToIso(lastDate, 1),
          amount: "",
          notes: "",
        },
      ];
    });
  }

  function updateBulkRow(
    id: string,
    field: "date" | "amount" | "notes",
    value: string
  ) {
    setBulkRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  }

  function removeBulkRow(id: string) {
    setBulkRows((prev) =>
      prev.length > 1 ? prev.filter((row) => row.id !== id) : prev
    );
  }

  const bulkSummary = useMemo(() => {
    let validCount = 0;
    let total = 0;
    for (const row of bulkRows) {
      const amt = Number(row.amount);
      if (!Number.isNaN(amt) && amt > 0 && row.date) {
        validCount += 1;
        total += amt;
      }
    }
    return { validCount, total: Number(total.toFixed(2)) };
  }, [bulkRows]);

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "bulk" && !editingTransaction && onSubmitBulk) {
      const items: TransactionFormInput[] = [];
      for (const row of bulkRows) {
        const amt = Number(row.amount);
        if (!row.amount.trim()) continue;
        if (Number.isNaN(amt) || amt <= 0) {
          setError("Every filled row must have a positive amount.");
          return;
        }
        const parsedDate = parseIsoDate(row.date);
        if (Number.isNaN(parsedDate.getTime())) {
          setError("Select a valid date for every row.");
          return;
        }
        items.push({
          time: formatSheetTimestamp(parsedDate),
          type,
          amount: amt,
          category:
            category.trim() || (type === "(+) Income" ? "Sale" : "Galloon"),
          account: account.trim() || "Cash",
          notes: row.notes.trim(),
        });
      }

      if (items.length === 0) {
        setError("Enter at least one amount to save.");
        return;
      }

      setSaving(true);
      try {
        await onSubmitBulk(items);
        onOpenChange(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save");
      } finally {
        setSaving(false);
      }
      return;
    }

    // Single mode
    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid positive amount.");
      return;
    }

    const parsedDate = parseIsoDate(dateValue);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Select a valid date.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit(
        {
          time: formatSheetTimestamp(parsedDate),
          type,
          amount: parsedAmount,
          category:
            category.trim() || (type === "(+) Income" ? "Sale" : "Galloon"),
          account: account.trim() || "Cash",
          notes: notes.trim(),
        },
        editingTransaction?.rowIndex
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={
        editingTransaction
          ? "Edit Transaction"
          : mode === "bulk"
            ? "Bulk Add Transactions"
            : "New Transaction"
      }
      className={mode === "bulk" ? "sm:max-w-xl" : "sm:max-w-md"}
    >
      <form onSubmit={handleFormSubmit} className="space-y-4">
        {/* Single / Bulk Segmented Toggle (only when adding) */}
        {!editingTransaction && onSubmitBulk && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode("single");
                setError(null);
              }}
              className={`rounded-md py-1.5 transition-all ${
                mode === "single"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Single
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("bulk");
                setError(null);
              }}
              className={`rounded-md py-1.5 transition-all ${
                mode === "bulk"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Bulk Add
            </button>
          </div>
        )}

        {mode === "single" ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tx-type">Type</Label>
                <Select value={type} onValueChange={handleTypeChange}>
                  <SelectTrigger id="tx-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="(+) Income">(+) Income</SelectItem>
                    <SelectItem value="(-) Expense">(-) Expense</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-amount">Amount (₱)</Label>
                <Input
                  id="tx-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx-date">Date</Label>
              <Input
                id="tx-date"
                type="date"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tx-category">Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => v && setCategory(v)}
                >
                  <SelectTrigger id="tx-category" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sale">Sale</SelectItem>
                    <SelectItem value="Galloon">Galloon</SelectItem>
                    <SelectItem value="Maintenance">Maintenance</SelectItem>
                    <SelectItem value="Electricity">Electricity</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-account">Account</Label>
                <Select
                  value={account}
                  onValueChange={(v) => v && setAccount(v)}
                >
                  <SelectTrigger id="tx-account" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="GCash">GCash</SelectItem>
                    <SelectItem value="Bank">Bank</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="tx-notes">Notes</Label>
                <button
                  type="button"
                  onClick={() => {
                    const prefix = "Actual amount write is ";
                    setNotes((prev) =>
                      prev.startsWith(prefix) ? prev : `${prefix}${prev.trim()}`
                    );
                    setTimeout(() => {
                      const el = notesInputRef.current;
                      if (el) {
                        el.focus();
                        el.setSelectionRange(el.value.length, el.value.length);
                      }
                    }, 0);
                  }}
                  className="rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-[0.98]"
                >
                  + &quot;Actual amount write is &quot;
                </button>
              </div>
              <Input
                ref={notesInputRef}
                id="tx-notes"
                placeholder="Optional note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </>
        ) : (
          /* BULK MODE */
          <div className="space-y-3.5 animate-fade-in">
            {/* Shared Type, Category, Account */}
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/80 bg-muted/30 p-2.5">
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Type
                </Label>
                <Select value={type} onValueChange={handleTypeChange}>
                  <SelectTrigger size="sm" className="w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="(+) Income">(+) Income</SelectItem>
                    <SelectItem value="(-) Expense">(-) Expense</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Category
                </Label>
                <Select
                  value={category}
                  onValueChange={(v) => v && setCategory(v)}
                >
                  <SelectTrigger size="sm" className="w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sale">Sale</SelectItem>
                    <SelectItem value="Galloon">Galloon</SelectItem>
                    <SelectItem value="Maintenance">Maintenance</SelectItem>
                    <SelectItem value="Electricity">Electricity</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Account
                </Label>
                <Select
                  value={account}
                  onValueChange={(v) => v && setAccount(v)}
                >
                  <SelectTrigger size="sm" className="w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="GCash">GCash</SelectItem>
                    <SelectItem value="Bank">Bank</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Dynamic Rows */}
            <div className="max-h-[38vh] space-y-2 overflow-y-auto pr-0.5">
              {bulkRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[1fr_92px_auto] gap-2 rounded-lg border border-border/70 p-2 sm:grid-cols-[135px_95px_1fr_auto]"
                >
                  <Input
                    type="date"
                    aria-label={`Row ${idx + 1} date`}
                    value={row.date}
                    onChange={(e) =>
                      updateBulkRow(row.id, "date", e.target.value)
                    }
                    className="h-8 text-xs"
                    required
                  />

                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="₱ 0"
                    aria-label={`Row ${idx + 1} amount`}
                    value={row.amount}
                    onChange={(e) =>
                      updateBulkRow(row.id, "amount", e.target.value)
                    }
                    className="h-8 text-xs tabular-nums"
                  />

                  <div className="col-span-2 flex items-center gap-1 sm:col-span-1">
                    <Input
                      placeholder="Note (optional)"
                      aria-label={`Row ${idx + 1} notes`}
                      value={row.notes}
                      onChange={(e) =>
                        updateBulkRow(row.id, "notes", e.target.value)
                      }
                      className="h-8 text-xs"
                    />
                    <button
                      type="button"
                      title='Insert "Actual amount write is "'
                      onClick={() => {
                        const prefix = "Actual amount write is ";
                        if (!row.notes.startsWith(prefix)) {
                          updateBulkRow(
                            row.id,
                            "notes",
                            `${prefix}${row.notes.trim()}`
                          );
                        }
                      }}
                      className="shrink-0 rounded border border-border bg-muted/60 px-1.5 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      Act.
                    </button>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove row"
                    disabled={bulkRows.length <= 1}
                    onClick={() => removeBulkRow(row.id)}
                    className="col-start-3 row-start-1 h-8 w-8 text-muted-foreground hover:text-destructive sm:col-start-auto sm:row-start-auto"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Add Row + Live Summary */}
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addBulkRow}
                className="h-7 gap-1 text-xs"
              >
                <Plus className="size-3.5" />
                Add Row
              </Button>

              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {bulkSummary.validCount} valid ·{" "}
                <strong className="text-foreground">
                  {formatPHP(bulkSummary.total)}
                </strong>
              </span>
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        <ResponsiveModalFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              saving || (mode === "bulk" && bulkSummary.validCount === 0)
            }
            className="gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
          >
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            {saving
              ? "Saving..."
              : editingTransaction
                ? "Update"
                : mode === "bulk"
                  ? `Save (${bulkSummary.validCount})`
                  : "Save"}
          </Button>
        </ResponsiveModalFooter>
      </form>
    </ResponsiveModal>
  );
}
