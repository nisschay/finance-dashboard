import { FinancialRecord } from "@/lib/types";

function cell(value: string): string {
  // Spreadsheets run text that starts with these characters as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function recordsToCsv(records: FinancialRecord[]): string {
  const rows = records.map((record) =>
    [
      record.date,
      record.type,
      cell(record.category),
      record.amount.toFixed(2),
      cell(record.notes ?? ""),
    ].join(","),
  );
  return ["Date,Type,Category,Amount,Notes", ...rows].join("\r\n");
}

export function downloadCsv(filename: string, csv: string): void {
  // The byte order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
