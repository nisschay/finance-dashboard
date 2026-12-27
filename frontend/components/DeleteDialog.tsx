"use client";

import { useState } from "react";

import Dialog from "@/components/Dialog";
import { deleteRecord } from "@/lib/api";
import { formatDay, formatMoney } from "@/lib/format";
import { FinancialRecord } from "@/lib/types";

interface DeleteDialogProps {
  record: FinancialRecord;
  onClose: () => void;
  onDeleted: () => void;
}

export default function DeleteDialog({ record, onClose, onDeleted }: DeleteDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteRecord(record.id);
      onDeleted();
    } catch (err) {
      setError((err as Error).message);
      setDeleting(false);
    }
  };

  return (
    <Dialog title="Delete this record?" onClose={onClose}>
      <p className="mt-2 text-muted">
        {record.category}, {formatMoney(record.amount)} on {formatDay(record.date)}. It will leave the records list and
        all totals.
      </p>
      {error ? (
        <p role="alert" className="notice-error mt-4">
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn">
          Cancel
        </button>
        <button type="button" disabled={deleting} onClick={() => void onDelete()} className="btn btn-danger">
          {deleting ? "Deleting..." : "Delete record"}
        </button>
      </div>
    </Dialog>
  );
}
