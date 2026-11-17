import { type Account, type ApiErrorBody, type Conversation, type StudyApi, StudyError } from "./contracts";
import { demoApi } from "./demo-api";

export const isDemo = process.env.NEXT_PUBLIC_DAHAM_MODE !== "api";

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const options: RequestInit = { method, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(30_000) };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`/api/v1${path}`, options);
  if (!response.ok) {
    const failure: ApiErrorBody | null = await response.json().catch(() => null);
    throw new StudyError(failure?.error?.message || "The study service is unavailable. Please try again.");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

const remoteApi: StudyApi = {
  session: async () => (await request<{ account: Account | null }>("/session")).account,
  login: (input) => request("/auth/login", "POST", input),
  signup: (input) => request("/auth/signup", "POST", input),
  logout: () => request("/auth/logout", "POST"),
  updateAccount: (input) => request("/account", "PATCH", input),
  listConversations: async () => (await request<{ conversations: Conversation[] }>("/conversations")).conversations,
  sendTurn: (input) => request("/turns", "POST", input),
};

export const studyApi = isDemo ? demoApi : remoteApi;
