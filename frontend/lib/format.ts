const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const wholeMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const compactMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatMoney = (value: number) => money.format(value);
export const formatWholeMoney = (value: number) => wholeMoney.format(value);
export const formatCompactMoney = (value: number) => compactMoney.format(value);
export const formatPercent = (value: number) => `${(value * 100).toFixed(1)}%`;

/** Dates arrive as YYYY-MM-DD. Reading them as local time keeps the day from shifting. */
function parseDay(day: string): Date {
  return new Date(`${day}T00:00:00`);
}

export function formatDay(day: string): string {
  return parseDay(day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatMonth(month: string, style: "short" | "long"): string {
  return parseDay(`${month}-01`).toLocaleDateString(
    "en-US",
    style === "short" ? { month: "short" } : { month: "long", year: "numeric" },
  );
}

/** YYYY-MM-DD in the reader's own time zone. */
export function toDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
