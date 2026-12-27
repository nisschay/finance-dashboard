import Link from "next/link";

import { formatPercent, formatWholeMoney } from "@/lib/format";
import { CategoryTotals, RecordType } from "@/lib/types";

interface CategoryBarsProps {
  type: RecordType;
  categories: CategoryTotals[];
}

/** Categories from largest to smallest. Each one opens its records. */
export default function CategoryBars({ type, categories }: CategoryBarsProps) {
  const rows = categories
    .map(({ category, income, expenses }) => ({ category, amount: type === "income" ? income : expenses }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  if (rows.length === 0) {
    return <p className="py-8 text-center text-muted">Nothing here yet.</p>;
  }

  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <ul className="-mx-2">
      {rows.map(({ category, amount }) => (
        <li key={category}>
          <Link
            href={`/records?${new URLSearchParams({ type, category })}`}
            className="block rounded-lg px-2 py-2 hover:bg-raised"
          >
            <span className="flex items-baseline gap-3">
              <span className="min-w-0 truncate" title={category}>
                {category}
              </span>
              <span className="ml-auto font-medium tabular-nums">{formatWholeMoney(amount)}</span>
              <span className="w-12 text-right text-xs tabular-nums text-muted">{formatPercent(amount / total)}</span>
            </span>
            <span
              className={`mt-1.5 block h-1.5 min-w-[3px] rounded-r ${type === "income" ? "bg-income" : "bg-expense"}`}
              style={{ width: `${(amount / rows[0].amount) * 100}%` }}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
