"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

import DeleteDialog from "@/components/DeleteDialog";
import RecordDialog from "@/components/RecordDialog";
import SignedIn from "@/components/SignedIn";
import { getAllRecords, getCategoryTotals, getRecords } from "@/lib/api";
import { downloadCsv, recordsToCsv } from "@/lib/csv";
import { formatDay, formatMoney, toDay } from "@/lib/format";
import { FinancialRecord, RecordFilters, RecordsPage as RecordsResult, User } from "@/lib/types";

const PAGE_SIZE = 20;
const FILTER_KEYS = ["type", "category", "from_date", "to_date"] as const;

type OpenDialog = { kind: "add" } | { kind: "edit" | "delete"; record: FinancialRecord } | null;

function Records({ user }: { user: User }) {
  const router = useRouter();
  const pathname = usePathname();
  // Filters live in the address, so a filtered view can be linked, reloaded and stepped back to.
  const search = useSearchParams().toString();
  const { filters, page } = useMemo(() => {
    const params = new URLSearchParams(search);
    return {
      filters: Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) ?? ""])) as RecordFilters,
      page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1),
    };
  }, [search]);
  const hasFilters = FILTER_KEYS.some((key) => filters[key]);

  const [result, setResult] = useState<RecordsResult | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [dialog, setDialog] = useState<OpenDialog>(null);

  const canEdit = user.role !== "viewer";
  const canDelete = user.role === "admin";

  const setParams = useCallback(
    (changes: Record<string, string>) => {
      const params = new URLSearchParams(search);
      for (const [key, value] of Object.entries(changes)) {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      }
      router.replace(params.size > 0 ? `${pathname}?${params}` : pathname, { scroll: false });
    },
    [router, pathname, search],
  );

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setError(null);

    getRecords(filters, page, PAGE_SIZE)
      .then((next) => {
        if (!isCurrent) {
          return;
        }
        // Happens when the last record on the last page is deleted, or a link is out of date.
        if (next.records.length === 0 && next.total > 0) {
          setParams({ page: String(Math.ceil(next.total / PAGE_SIZE)) });
          return;
        }
        setResult(next);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (isCurrent) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [filters, page, version, setParams]);

  useEffect(() => {
    // Only fills the category choices. A failure shows up in the list request above.
    getCategoryTotals()
      .then((totals) => setCategories(totals.map((item) => item.category)))
      .catch(() => {});
  }, [version]);

  const refresh = () => {
    setDialog(null);
    setVersion((current) => current + 1);
  };

  const onExport = async () => {
    setExporting(true);
    setError(null);
    try {
      downloadCsv(`records-${toDay(new Date())}.csv`, recordsToCsv(await getAllRecords(filters)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const total = result?.total ?? 0;
  const first = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(page * PAGE_SIZE, total);
  // A linked category stays selectable even before the list of categories has loaded.
  const categoryOptions =
    filters.category && !categories.includes(filters.category) ? [filters.category, ...categories] : categories;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Records</h1>
        <button type="button" onClick={() => void onExport()} disabled={exporting || total === 0} className="btn">
          {exporting ? "Exporting..." : "Export CSV"}
        </button>
        {canEdit ? (
          <button type="button" onClick={() => setDialog({ kind: "add" })} className="btn btn-primary">
            Add record
          </button>
        ) : null}
      </div>

      <section className="card overflow-hidden" aria-label="Records">
        <div className="grid grid-cols-2 items-end gap-3 border-b border-line p-4 md:flex">
          <label className="min-w-0 md:w-36">
            <span className="mb-1 block text-xs text-muted">Type</span>
            <select
              value={filters.type}
              onChange={(event) => setParams({ type: event.target.value, page: "" })}
              className="field"
            >
              <option value="">All</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <label className="min-w-0 md:w-48">
            <span className="mb-1 block text-xs text-muted">Category</span>
            <select
              value={filters.category}
              onChange={(event) => setParams({ category: event.target.value, page: "" })}
              className="field"
            >
              <option value="">All</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-xs text-muted">From</span>
            <input
              type="date"
              value={filters.from_date}
              max={filters.to_date || undefined}
              onChange={(event) => setParams({ from_date: event.target.value, page: "" })}
              className="field"
            />
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-xs text-muted">To</span>
            <input
              type="date"
              value={filters.to_date}
              min={filters.from_date || undefined}
              onChange={(event) => setParams({ to_date: event.target.value, page: "" })}
              className="field"
            />
          </label>
          {hasFilters ? (
            <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="btn col-span-2">
              Clear filters
            </button>
          ) : null}
        </div>

        {error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-line p-4 text-danger">
            {error}
            <button type="button" onClick={refresh} className="btn h-8">
              Try again
            </button>
          </div>
        ) : null}

        <div className={`transition-opacity ${loading && result ? "opacity-50" : ""}`} aria-busy={loading}>
          {!result ? (
            <p className="p-12 text-center text-muted">{loading ? "Loading records..." : "No records to show."}</p>
          ) : result.records.length === 0 ? (
            <p className="p-12 text-center text-muted">
              {hasFilters ? "No records match these filters." : "No records yet."}
            </p>
          ) : (
            <table className="w-full">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Date</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="hidden px-4 py-2.5 font-medium md:table-cell">Notes</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                  {canEdit ? (
                    <th className="w-0 py-2.5 pr-4">
                      <span className="sr-only">Actions</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {result.records.map((record) => {
                  const name = `${record.category}, ${formatDay(record.date)}`;
                  return (
                    <tr key={record.id} className="border-t border-line">
                      <td className="hidden whitespace-nowrap px-4 py-2.5 tabular-nums text-muted sm:table-cell">
                        {formatDay(record.date)}
                      </td>
                      <td className="px-4 py-2.5 [overflow-wrap:anywhere] md:min-w-48">
                        {record.category}
                        <span className="block text-xs text-muted sm:hidden">{formatDay(record.date)}</span>
                      </td>
                      <td className="hidden w-full max-w-0 truncate px-4 py-2.5 text-muted md:table-cell" title={record.notes ?? undefined}>
                        {record.notes}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-medium tabular-nums">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${record.type === "income" ? "bg-income" : "bg-expense"}`}
                          />
                          <span className="sr-only">{record.type}</span>
                          {record.type === "income" ? "+" : "-"}
                          {formatMoney(record.amount)}
                        </span>
                      </td>
                      {canEdit ? (
                        <td className="py-2.5 pr-4">
                          <div className="flex flex-col justify-end gap-1.5 sm:flex-row">
                            <button
                              type="button"
                              onClick={() => setDialog({ kind: "edit", record })}
                              className="btn h-7 px-2.5 text-xs"
                              aria-label={`Edit ${name}`}
                            >
                              Edit
                            </button>
                            {canDelete ? (
                              <button
                                type="button"
                                onClick={() => setDialog({ kind: "delete", record })}
                                className="btn h-7 px-2.5 text-xs text-danger"
                                aria-label={`Delete ${name}`}
                              >
                                Delete
                              </button>
                            ) : null}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line p-4">
          <p className="tabular-nums text-muted" aria-live="polite">
            {first}-{last} of {total}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading || page <= 1}
              onClick={() => setParams({ page: page === 2 ? "" : String(page - 1) })}
              className="btn"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={loading || last >= total}
              onClick={() => setParams({ page: String(page + 1) })}
              className="btn"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {dialog?.kind === "add" ? (
        <RecordDialog record={null} categories={categories} onClose={() => setDialog(null)} onSaved={refresh} />
      ) : null}
      {dialog?.kind === "edit" ? (
        <RecordDialog record={dialog.record} categories={categories} onClose={() => setDialog(null)} onSaved={refresh} />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteDialog record={dialog.record} onClose={() => setDialog(null)} onDeleted={refresh} />
      ) : null}
    </>
  );
}

export default function RecordsPage() {
  return (
    <SignedIn>
      {(user) => (
        <Suspense>
          <Records user={user} />
        </Suspense>
      )}
    </SignedIn>
  );
}
