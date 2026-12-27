"use client";

import Link from "next/link";
import { ReactNode, useCallback, useEffect, useState } from "react";

import CashFlowChart from "@/components/CashFlowChart";
import CategoryBars from "@/components/CategoryBars";
import SignedIn from "@/components/SignedIn";
import { getCategoryTotals, getMonthlyTotals, getRecentRecords, getSummary } from "@/lib/api";
import { formatDay, formatMoney, formatMonth, formatPercent } from "@/lib/format";
import { CategoryTotals, FinancialRecord, MonthTotals, Summary, User } from "@/lib/types";

const MONTHS_SHOWN = 12;
const RECENT_SHOWN = 6;

interface DashboardData {
  summary: Summary;
  categories: CategoryTotals[];
  months: MonthTotals[];
  recent: FinancialRecord[];
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="card min-w-0 p-3 sm:p-4">
      <dt className="text-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{value}</dd>
      <dd className="mt-1 text-xs text-muted">{detail}</dd>
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card min-w-0 p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function MonthTable({ months }: { months: MonthTotals[] }) {
  return (
    <details className="mt-4 border-t border-line pt-3">
      <summary className="w-fit cursor-pointer text-muted hover:text-ink">View as table</summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-2 font-medium">Month</th>
              <th className="py-2 pl-4 text-right font-medium">Income</th>
              <th className="py-2 pl-4 text-right font-medium">Expenses</th>
              <th className="py-2 pl-4 text-right font-medium">Net</th>
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map(({ month, income, expenses, net }) => (
              <tr key={month} className="border-t border-line">
                <td className="whitespace-nowrap py-2">{formatMonth(month, "long")}</td>
                <td className="py-2 pl-4 text-right">{formatMoney(income)}</td>
                <td className="py-2 pl-4 text-right">{formatMoney(expenses)}</td>
                <td className="py-2 pl-4 text-right font-medium">{formatMoney(net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Skeleton() {
  return (
    <div role="status" aria-label="Loading dashboard" className="animate-pulse space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="card h-[106px]" />
        ))}
      </div>
      <div className="card h-[370px]" />
    </div>
  );
}

function Dashboard({ user }: { user: User }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [summary, categories, months, recent] = await Promise.all([
        getSummary(),
        getCategoryTotals(),
        getMonthlyTotals(MONTHS_SHOWN),
        getRecentRecords(RECENT_SHOWN),
      ]);
      setData({ summary, categories, months, recent });
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => void load(), [load]);

  if (error) {
    return (
      <div role="alert" className="card p-8 text-center">
        <p>{error}</p>
        <button type="button" onClick={() => void load()} className="btn mt-4">
          Try again
        </button>
      </div>
    );
  }

  if (!data) {
    return <Skeleton />;
  }

  const { summary, categories, months, recent } = data;

  if (summary.total_records === 0) {
    return (
      <div className="card px-6 py-16 text-center">
        <h2 className="text-lg font-semibold">No records yet</h2>
        <p className="mt-2 text-muted">
          {user.role === "viewer"
            ? "Charts and totals appear once an analyst adds the first record."
            : "Add the first record to see totals and charts."}
        </p>
        {user.role !== "viewer" ? (
          <Link href="/records" className="btn btn-primary mt-6">
            Go to records
          </Link>
        ) : null}
      </div>
    );
  }

  const thisMonth = months[months.length - 1];
  const incomeCount = categories.filter((category) => category.income > 0).length;
  const expenseCount = categories.filter((category) => category.expenses > 0).length;
  const plural = (count: number) => `${count} ${count === 1 ? "category" : "categories"}`;

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label="Net balance"
          value={formatMoney(summary.net_balance)}
          detail={
            summary.total_income > 0
              ? `${formatPercent(summary.net_balance / summary.total_income)} of income kept`
              : "No income yet"
          }
        />
        <Stat label="Income" value={formatMoney(summary.total_income)} detail={`From ${plural(incomeCount)}`} />
        <Stat label="Expenses" value={formatMoney(summary.total_expenses)} detail={`Across ${plural(expenseCount)}`} />
        <Stat label="This month so far" value={formatMoney(thisMonth.net)} detail={`Net, ${formatMonth(thisMonth.month, "long")}`} />
      </dl>

      <Panel title={`Income and expenses, last ${MONTHS_SHOWN} months`}>
        <div className="pt-2">
          <CashFlowChart months={months} />
        </div>
        <MonthTable months={months} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Where it goes">
          <CategoryBars type="expense" categories={categories} />
        </Panel>
        <Panel title="Where it comes from">
          <CategoryBars type="income" categories={categories} />
        </Panel>
        <Panel
          title="Latest records"
          action={
            <Link href="/records" className="link text-xs">
              See all
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {recent.map((record) => (
              <li key={record.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate" title={record.category}>
                    {record.category}
                  </p>
                  <p className="text-xs text-muted">{formatDay(record.date)}</p>
                </div>
                <p className="ml-auto font-medium tabular-nums">
                  {record.type === "income" ? "+" : "-"}
                  {formatMoney(record.amount)}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <SignedIn>
      {(user) => (
        <>
          <h1 className="mb-5 text-2xl font-semibold tracking-tight">Dashboard</h1>
          <Dashboard user={user} />
        </>
      )}
    </SignedIn>
  );
}
