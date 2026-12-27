import { formatCompactMoney, formatMoney, formatMonth } from "@/lib/format";
import { MonthTotals } from "@/lib/types";

const PLOT_HEIGHT = 200;

/** The smallest round number at or above the value that splits into four clean steps. */
function roundUp(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 6, 8, 10].map((step) => step * magnitude).find((candidate) => candidate >= value)!;
}

function Swatch({ className }: { className: string }) {
  return <span className={`inline-block h-2.5 w-2.5 rounded-sm ${className}`} />;
}

export default function CashFlowChart({ months }: { months: MonthTotals[] }) {
  const top = roundUp(Math.max(...months.flatMap((month) => [month.income, month.expenses]), 1));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((share) => share * top);

  return (
    <div>
      <div className="flex gap-3">
        <div
          className="flex flex-col justify-between text-right text-xs tabular-nums text-muted"
          style={{ height: PLOT_HEIGHT }}
          aria-hidden="true"
        >
          {ticks.map((tick) => (
            <span key={tick} className="h-0 -translate-y-2">
              {formatCompactMoney(tick)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-x-0 top-0 flex flex-col justify-between" style={{ height: PLOT_HEIGHT }}>
            {ticks.map((tick) => (
              <span key={tick} className={`h-px ${tick === 0 ? "bg-control" : "bg-line"}`} />
            ))}
          </div>

          <ul className="relative flex">
            {months.map((month, index) => {
              // Keeps the tooltip inside the card at both ends.
              const share = months.length > 1 ? index / (months.length - 1) : 0.5;
              return (
                <li
                  key={month.month}
                  tabIndex={0}
                  aria-label={`${formatMonth(month.month, "long")}: income ${formatMoney(month.income)}, expenses ${formatMoney(month.expenses)}, net ${formatMoney(month.net)}`}
                  className="group relative min-w-0 flex-1 rounded-md hover:bg-raised/60 focus-visible:bg-raised/60"
                >
                  <div className="flex items-end justify-center gap-0.5" style={{ height: PLOT_HEIGHT }}>
                    <span
                      className="w-[32%] max-w-[20px] rounded-t bg-income"
                      style={{ height: `${(month.income / top) * 100}%` }}
                    />
                    <span
                      className="w-[32%] max-w-[20px] rounded-t bg-expense"
                      style={{ height: `${(month.expenses / top) * 100}%` }}
                    />
                  </div>
                  <span className="mt-2 block text-center text-xs text-muted">
                    {formatMonth(month.month, "short").charAt(0)}
                    <span className="hidden sm:inline">{formatMonth(month.month, "short").slice(1)}</span>
                  </span>

                  <div
                    className="card pointer-events-none invisible absolute top-2 z-10 w-52 p-3 shadow-lg group-hover:visible group-focus-visible:visible"
                    style={{ left: `${share * 100}%`, transform: `translateX(-${share * 100}%)` }}
                    aria-hidden="true"
                  >
                    <p className="mb-1.5 text-xs text-muted">{formatMonth(month.month, "long")}</p>
                    <dl className="space-y-1 tabular-nums">
                      <div className="flex items-center gap-2">
                        <dt className="flex items-center gap-2 text-muted">
                          <Swatch className="bg-income" /> Income
                        </dt>
                        <dd className="ml-auto font-medium">{formatMoney(month.income)}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <dt className="flex items-center gap-2 text-muted">
                          <Swatch className="bg-expense" /> Expenses
                        </dt>
                        <dd className="ml-auto font-medium">{formatMoney(month.expenses)}</dd>
                      </div>
                      <div className="flex items-center gap-2 border-t border-line pt-1">
                        <dt className="text-muted">Net</dt>
                        <dd className="ml-auto font-medium">{formatMoney(month.net)}</dd>
                      </div>
                    </dl>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="mt-4 flex gap-5 text-xs text-muted">
        <span className="flex items-center gap-2">
          <Swatch className="bg-income" /> Income
        </span>
        <span className="flex items-center gap-2">
          <Swatch className="bg-expense" /> Expenses
        </span>
      </div>
    </div>
  );
}
