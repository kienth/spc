"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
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
  isLiveConnected: boolean;
}

function toDatetimeLocalValue(timeStr?: string): string {
  const date = timeStr ? new Date(timeStr) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = safe.getFullYear();
  const mm = String(safe.getMonth() + 1).padStart(2, "0");
  const dd = String(safe.getDate()).padStart(2, "0");
  const hh = String(safe.getHours()).padStart(2, "0");
  const min = String(safe.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function TransactionDialog({
  open,
  onOpenChange,
  editingTransaction,
  onSubmit,
  isLiveConnected,
}: TransactionDialogProps) {
  const [dateTimeLocal, setDateTimeLocal] = useState("");
  const [type, setType] = useState<TransactionType>("(+) Income");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Sale");
  const [account, setAccount] = useState("Cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTransaction) {
      setDateTimeLocal(toDatetimeLocalValue(editingTransaction.time));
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
      setDateTimeLocal(toDatetimeLocalValue());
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
      setError("Please enter a valid positive amount.");
      return;
    }

    const parsedDate = new Date(dateTimeLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Please select a valid date and time.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit(
        {
          time: formatSheetTimestamp(parsedDate),
          type,
          amount: parsedAmount,
          category: category.trim() || (type === "(+) Income" ? "Sale" : "Galloon"),
          account: account.trim() || "Cash",
          notes: notes.trim(),
        },
        editingTransaction?.rowIndex
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editingTransaction ? "Edit Transaction" : "Add Water Vendo Transaction"}
          </DialogTitle>
          <DialogDescription>
            {isLiveConnected
              ? "Changes will sync directly to your Water Vendo Google Sheet."
              : "Running in local snapshot mode. Connect your Apps Script URL in Settings to write to Google Sheets."}
          </DialogDescription>
        </DialogHeader>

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
                step="0.01"
                min="0"
                placeholder="e.g. 240"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-time">Date &amp; Time</Label>
            <Input
              id="tx-time"
              type="datetime-local"
              value={dateTimeLocal}
              onChange={(e) => setDateTimeLocal(e.target.value)}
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
            <Label htmlFor="tx-notes">Notes (optional)</Label>
            <Input
              id="tx-notes"
              placeholder="e.g. Actual amount write is 295"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : editingTransaction
                  ? "Save Changes"
                  : "Add Transaction"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
