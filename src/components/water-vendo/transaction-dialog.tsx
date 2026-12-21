"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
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
import { formatSheetTimestamp } from "@/lib/water-vendo";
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
}

function toDateInputValue(timeStr?: string): string {
  const date = timeStr ? new Date(timeStr) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = safe.getFullYear();
  const mm = String(safe.getMonth() + 1).padStart(2, "0");
  const dd = String(safe.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function TransactionDialog({
  open,
  onOpenChange,
  editingTransaction,
  onSubmit,
}: TransactionDialogProps) {
  const [dateValue, setDateValue] = useState("");
  const [type, setType] = useState<TransactionType>("(+) Income");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Sale");
  const [account, setAccount] = useState("Cash");
  const [notes, setNotes] = useState("");
  const notesInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTransaction) {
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

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid positive amount.");
      return;
    }

    const [y, m, d] = dateValue.split("-").map(Number);
    const parsedDate = y && m && d ? new Date(y, m - 1, d) : new Date(NaN);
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
      title={editingTransaction ? "Edit Transaction" : "New Transaction"}
    >
      <form onSubmit={handleFormSubmit} className="space-y-4">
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
            <Select value={category} onValueChange={(v) => v && setCategory(v)}>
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
            <Select value={account} onValueChange={(v) => v && setAccount(v)}>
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
            disabled={saving}
            className="gap-1.5 bg-sky-600 text-white hover:bg-sky-700"
          >
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            {saving ? "Saving..." : editingTransaction ? "Update" : "Save"}
          </Button>
        </ResponsiveModalFooter>
      </form>
    </ResponsiveModal>
  );
}
