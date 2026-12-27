"use client";

import { FormEvent, useId, useState } from "react";

import Dialog from "@/components/Dialog";
import { createRecord, updateRecord } from "@/lib/api";
import { toDay } from "@/lib/format";
import { FinancialRecord, RecordInput, RecordType } from "@/lib/types";

interface RecordDialogProps {
  /** The record to edit, or null to add one. */
  record: FinancialRecord | null;
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
}

const TYPES: RecordType[] = ["expense", "income"];

export default function RecordDialog({ record, categories, onClose, onSaved }: RecordDialogProps) {
  const id = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name)).trim();

    const input: RecordInput = {
      type: text("type") as RecordType,
      amount: Number(text("amount")),
      category: text("category"),
      date: text("date"),
      notes: text("notes") || null,
    };
    if (!input.category) {
      setError("Enter a category.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (record) {
        const changes = Object.fromEntries(
          Object.entries(input).filter(([key, value]) => record[key as keyof RecordInput] !== value),
        );
        if (Object.keys(changes).length > 0) {
          await updateRecord(record.id, changes);
        }
      } else {
        await createRecord(input);
      }
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <Dialog title={record ? "Edit record" : "Add record"} onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-5 space-y-4">
        <fieldset>
          <legend className="mb-1.5 font-medium">Type</legend>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map((type) => (
              <label
                key={type}
                className="flex h-9 cursor-pointer items-center justify-center rounded-lg border border-control capitalize has-[:checked]:border-transparent has-[:checked]:bg-brand has-[:checked]:font-medium has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-income"
              >
                <input
                  type="radio"
                  name="type"
                  value={type}
                  defaultChecked={(record?.type ?? "expense") === type}
                  className="sr-only"
                />
                {type}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label htmlFor={`${id}-amount`} className="mb-1.5 block font-medium">
              Amount (USD)
            </label>
            <input
              id={`${id}-amount`}
              name="amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              max="9999999999.99"
              step="0.01"
              required
              autoFocus
              placeholder="0.00"
              defaultValue={record?.amount}
              className="field"
            />
          </div>
          <div className="min-w-0">
            <label htmlFor={`${id}-date`} className="mb-1.5 block font-medium">
              Date
            </label>
            <input
              id={`${id}-date`}
              name="date"
              type="date"
              required
              defaultValue={record?.date ?? toDay(new Date())}
              className="field"
            />
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-category`} className="mb-1.5 block font-medium">
            Category
          </label>
          <input
            id={`${id}-category`}
            name="category"
            list={`${id}-categories`}
            autoComplete="off"
            maxLength={100}
            required
            placeholder="Pick one or type a new one"
            defaultValue={record?.category}
            className="field"
          />
          <datalist id={`${id}-categories`}>
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>

        <div>
          <label htmlFor={`${id}-notes`} className="mb-1.5 block font-medium">
            Notes <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={`${id}-notes`}
            name="notes"
            rows={3}
            defaultValue={record?.notes ?? ""}
            className="field h-auto py-2"
          />
        </div>

        {error ? (
          <p role="alert" className="notice-error">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? "Saving..." : record ? "Save changes" : "Add record"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
