/**
 * Demo mode: a stand-in for the API that lives in this browser tab.
 *
 * It answers the same requests as the real API, with the same role checks, so every
 * screen runs unchanged. Data is kept in sessionStorage and is gone when the tab closes.
 */
import { toDay } from "@/lib/format";
import { FinancialRecord, RecordInput, User, UserRole } from "@/lib/types";

const STORAGE_KEY = "finance-dashboard-demo";
const DEMO_USER_ID = 1;

interface DemoState {
  records: FinancialRecord[];
  users: User[];
  nextId: number;
}

export interface DemoResponse {
  status: number;
  body: unknown;
  total?: number;
}

// Category, day of month, amount, how much the amount varies, note.
const MONTHLY: Array<[RecordInput["type"], string, number, number, number, string]> = [
  ["income", "Retainers", 1, 8200, 0.06, "Monthly support contracts"],
  ["income", "Client Work", 9, 9400, 0.55, "Project milestone"],
  ["income", "Client Work", 22, 6100, 0.7, "Project milestone"],
  ["income", "Workshops", 17, 1500, 0.6, "Team training day"],
  ["expense", "Payroll", 28, 9800, 0.04, "Salaries and contractors"],
  ["expense", "Rent", 2, 2100, 0, "Studio on 4th Street"],
  ["expense", "Software", 5, 640, 0.15, "Design and hosting tools"],
  ["expense", "Marketing", 12, 900, 0.8, "Ads and sponsorships"],
  ["expense", "Travel", 19, 720, 0.9, "Client visit"],
  ["expense", "Equipment", 24, 480, 1, "Desk and laptop upgrades"],
  ["expense", "Insurance", 14, 310, 0, "Business cover"],
];

function seed(): DemoState {
  // A fixed sequence, so everyone sees the same believable numbers.
  let state = 20260;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;

  const today = new Date();
  const records: FinancialRecord[] = [];

  for (let ago = 11; ago >= 0; ago -= 1) {
    for (const [type, category, day, base, spread, notes] of MONTHLY) {
      const amount = Math.round(base * (1 + (random() - 0.5) * spread) * 100) / 100;
      const date = new Date(today.getFullYear(), today.getMonth() - ago, day);
      if (date <= today) {
        records.push({ id: records.length + 1, type, category, amount, date: toDay(date), notes });
      }
    }
  }

  const person = (id: number, name: string, role: UserRole, status: User["status"] = "active"): User => ({
    id,
    name,
    email: `${name.split(" ")[0].toLowerCase()}@example.com`,
    role,
    status,
  });

  return {
    records,
    users: [
      person(DEMO_USER_ID, "Demo User", "admin"),
      person(2, "Priya Nair", "admin"),
      person(3, "Marcus Webb", "analyst"),
      person(4, "Elena Costa", "analyst"),
      person(5, "Tom Okafor", "viewer"),
      person(6, "Hana Sato", "viewer", "inactive"),
    ],
    nextId: records.length + 1,
  };
}

function load(): DemoState {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as DemoState) : seed();
}

function save(state: DemoState): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function isDemo(): boolean {
  return typeof window !== "undefined" && sessionStorage.getItem(STORAGE_KEY) !== null;
}

export function startDemo(): User {
  const state = load();
  save(state);
  return currentUser(state);
}

export function stopDemo(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function setDemoRole(role: UserRole): User {
  const state = load();
  const user = currentUser(state);
  user.role = role;
  save(state);
  return user;
}

function currentUser(state: DemoState): User {
  return state.users.find((user) => user.id === DEMO_USER_ID)!;
}

const newestFirst = (a: FinancialRecord, b: FinancialRecord) =>
  b.date.localeCompare(a.date) || b.id - a.id;

const sumOf = (records: FinancialRecord[], type: RecordInput["type"]) =>
  records.reduce((sum, record) => (record.type === type ? sum + record.amount : sum), 0);

function titleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function demoTrends(months: number, records = seed().records) {
  const today = new Date();
  return Array.from({ length: months }, (_, index) => {
    const month = toDay(new Date(today.getFullYear(), today.getMonth() - (months - 1 - index), 1)).slice(0, 7);
    const inMonth = records.filter((record) => record.date.startsWith(month));
    const income = sumOf(inMonth, "income");
    const expenses = sumOf(inMonth, "expense");
    return { month, total_income: income, total_expenses: expenses, net: income - expenses };
  });
}

export function demoRequest(method: string, path: string, body?: unknown): DemoResponse {
  const state = load();
  const { role } = currentUser(state);
  const url = new URL(path, "http://demo");
  const query = url.searchParams;
  const [resource, id, field] = url.pathname.split("/").filter(Boolean);
  const reject = (status: number, detail: string): DemoResponse => ({ status, body: { detail } });
  const forbidden = () => reject(403, "Insufficient role permissions");

  if (resource === "dashboard") {
    const { records } = state;
    if (id === "summary") {
      const income = sumOf(records, "income");
      const expenses = sumOf(records, "expense");
      return {
        status: 200,
        body: {
          total_income: income,
          total_expenses: expenses,
          net_balance: income - expenses,
          total_records: records.length,
        },
      };
    }
    if (id === "by-category") {
      const names = [...new Set(records.map((record) => record.category))].sort();
      return {
        status: 200,
        body: names.map((category) => {
          const matching = records.filter((record) => record.category === category);
          return {
            category,
            total_income: sumOf(matching, "income"),
            total_expense: sumOf(matching, "expense"),
          };
        }),
      };
    }
    if (id === "trends") {
      return { status: 200, body: demoTrends(Number(query.get("months")), records) };
    }
    if (id === "recent") {
      return { status: 200, body: [...records].sort(newestFirst).slice(0, Number(query.get("limit"))) };
    }
  }

  if (resource === "records") {
    if (method === "GET") {
      const page = Number(query.get("page"));
      const limit = Number(query.get("limit"));
      const type = query.get("type");
      const category = query.get("category");
      const from = query.get("from_date");
      const to = query.get("to_date");
      const matching = state.records
        .filter(
          (record) =>
            (!type || record.type === type) &&
            (!category || record.category.toLowerCase() === category.trim().toLowerCase()) &&
            (!from || record.date >= from) &&
            (!to || record.date <= to),
        )
        .sort(newestFirst);
      return { status: 200, body: matching.slice((page - 1) * limit, page * limit), total: matching.length };
    }

    if (role === "viewer" || (method === "DELETE" && role !== "admin")) {
      return forbidden();
    }

    const input = body as Partial<RecordInput>;
    if (method === "POST") {
      const record = { ...(input as RecordInput), category: titleCase(input.category!), id: state.nextId };
      state.nextId += 1;
      state.records.push(record);
      save(state);
      return { status: 201, body: record };
    }

    const record = state.records.find((candidate) => candidate.id === Number(id));
    if (!record) {
      return reject(404, "Financial record not found");
    }
    if (method === "DELETE") {
      state.records = state.records.filter((candidate) => candidate !== record);
      save(state);
      return { status: 204, body: undefined };
    }
    Object.assign(record, input, input.category && { category: titleCase(input.category) });
    save(state);
    return { status: 200, body: record };
  }

  if (resource === "users") {
    if (role !== "admin") {
      return forbidden();
    }
    if (method === "GET") {
      return { status: 200, body: state.users };
    }
    const user = state.users.find((candidate) => candidate.id === Number(id));
    if (!user) {
      return reject(404, "User not found");
    }
    if (user.id === DEMO_USER_ID) {
      return reject(400, "You cannot change your own role or status");
    }
    if (field === "role" || field === "status") {
      Object.assign(user, body);
      save(state);
      return { status: 200, body: user };
    }
  }

  return reject(404, "Not found");
}
