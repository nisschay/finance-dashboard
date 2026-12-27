import { demoRequest, isDemo } from "@/lib/demo";
import { auth } from "@/lib/firebase";
import {
  CategoryTotals,
  FinancialRecord,
  MonthTotals,
  RecordFilters,
  RecordInput,
  RecordsPage,
  Summary,
  User,
  UserRole,
  UserStatus,
} from "@/lib/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
const MAX_PAGE_SIZE = 100;

interface ApiResponse<T> {
  body: T;
  /** How many items match in total, when the endpoint reports it. */
  total?: number;
}

type Json = Record<string, any>;

function errorMessage(body: unknown, status: number): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") {
    return detail;
  }
  // Validation errors arrive as a list.
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string") {
    return detail[0].msg.replace(/^Value error, /, "");
  }
  return `The server could not complete this request (error ${status}).`;
}

async function send(method: string, path: string, body?: unknown): Promise<ApiResponse<unknown> & { status: number }> {
  if (isDemo()) {
    return demoRequest(method, path, body);
  }

  if (!API_BASE_URL) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
  }

  const token = await auth?.currentUser?.getIdToken();
  if (!token) {
    throw new Error("You are signed out. Sign in and try again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }

  const total = response.headers.get("X-Total-Count");
  return {
    status: response.status,
    body: response.status === 204 ? undefined : await response.json().catch(() => null),
    total: total === null ? undefined : Number(total),
  };
}

async function request<T>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
  const response = await send(method, path, body);
  if (response.status >= 400) {
    throw new Error(errorMessage(response.body, response.status));
  }
  return response as ApiResponse<T>;
}

// The API sends amounts as decimal strings so they stay exact in transit.
const toRecord = (raw: Json): FinancialRecord => ({
  id: raw.id,
  amount: Number(raw.amount),
  type: raw.type,
  category: raw.category,
  date: raw.date,
  notes: raw.notes || null,
});

/** Creates the user on first sign-in, and returns their current role and status. */
export async function syncUser(identity: { firebase_uid: string; email: string; name: string }): Promise<User> {
  return (await request<User>("POST", "/users/sync", identity)).body;
}

export async function getUsers(): Promise<User[]> {
  return (await request<User[]>("GET", "/users/")).body;
}

export async function updateUserRole(id: number, role: UserRole): Promise<User> {
  return (await request<User>("PATCH", `/users/${id}/role`, { role })).body;
}

export async function updateUserStatus(id: number, status: UserStatus): Promise<User> {
  return (await request<User>("PATCH", `/users/${id}/status`, { status })).body;
}

async function fetchRecords(filters: RecordFilters, page: number, limit: number) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      query.set(key, value);
    }
  }
  const { body, total } = await request<Json[]>("GET", `/records/?${query}`);
  return { records: body.map(toRecord), total };
}

export async function getRecords(filters: RecordFilters, page: number, limit: number): Promise<RecordsPage> {
  const { records, total } = await fetchRecords(filters, page, limit);
  // An API deployed before X-Total-Count existed does not report a total, so count instead.
  return { records, total: total ?? (await getAllRecords(filters)).length };
}

export async function getAllRecords(filters: RecordFilters): Promise<FinancialRecord[]> {
  const all: FinancialRecord[] = [];
  for (let page = 1; ; page += 1) {
    const { records } = await fetchRecords(filters, page, MAX_PAGE_SIZE);
    all.push(...records);
    if (records.length < MAX_PAGE_SIZE) {
      return all;
    }
  }
}

export async function createRecord(input: RecordInput): Promise<FinancialRecord> {
  return toRecord((await request<Json>("POST", "/records/", input)).body);
}

export async function updateRecord(id: number, changes: Partial<RecordInput>): Promise<FinancialRecord> {
  return toRecord((await request<Json>("PATCH", `/records/${id}`, changes)).body);
}

export async function deleteRecord(id: number): Promise<void> {
  await request("DELETE", `/records/${id}`);
}

export async function getSummary(): Promise<Summary> {
  const { body } = await request<Json>("GET", "/dashboard/summary");
  return {
    total_income: Number(body.total_income),
    total_expenses: Number(body.total_expenses),
    net_balance: Number(body.net_balance),
    total_records: Number(body.total_records),
  };
}

export async function getCategoryTotals(): Promise<CategoryTotals[]> {
  const { body } = await request<Json[]>("GET", "/dashboard/by-category");
  return body.map((raw) => ({
    category: raw.category,
    income: Number(raw.total_income),
    expenses: Number(raw.total_expense),
  }));
}

export const toMonthTotals = (raw: Json): MonthTotals => ({
  month: raw.month,
  income: Number(raw.total_income),
  expenses: Number(raw.total_expenses),
  net: Number(raw.net),
});

export async function getMonthlyTotals(months: number): Promise<MonthTotals[]> {
  return (await request<Json[]>("GET", `/dashboard/trends?months=${months}`)).body.map(toMonthTotals);
}

export async function getRecentRecords(limit: number): Promise<FinancialRecord[]> {
  return (await request<Json[]>("GET", `/dashboard/recent?limit=${limit}`)).body.map(toRecord);
}
