import { API } from "./config";
import type { DailyActivityIn, Dashboard, Goals, Progress, User, Workout, WorkoutIn } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
/** Thrown when the server can't be reached at all (offline, server asleep, wrong URL). */
export class NetworkError extends Error {}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;
export const setToken = (t: string | null) => { token = t; };
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

const TIMEOUT_MS = 45000; // free hosts can take ~1 min to wake up from sleep

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch {
    throw new NetworkError("Can't reach the server. Check your connection.");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401 && token) onUnauthorized?.();
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const j = await res.json();
      if (typeof j.detail === "string") msg = j.detail;
      else if (Array.isArray(j.detail)) msg = j.detail.map((d: any) => `${(d.loc || []).slice(-1)[0]}: ${d.msg}`).join("\n");
    } catch { /* keep default */ }
    throw new ApiError(res.status, msg);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  register: (name: string, email: string, password: string) =>
    request<{ access_token: string; user: User }>("POST", "/auth/register", { name, email, password }),
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("POST", "/auth/login", { email, password }),
  me: () => request<User>("GET", "/auth/me"),
  deleteAccount: () => request<void>("DELETE", "/auth/me"),

  dashboard: (date: string) => request<Dashboard>("GET", `/dashboard?date=${date}`),
  progress: (period: string, date: string) => request<Progress>("GET", `/progress?period=${period}&date=${date}`),

  workouts: (limit = 30) => request<Workout[]>("GET", `/workouts?limit=${limit}`),
  addWorkout: (w: WorkoutIn) => request<Workout>("POST", "/workouts", w),
  deleteWorkout: (id: number) => request<void>("DELETE", `/workouts/${id}`),

  goals: () => request<Goals>("GET", "/goals"),
  saveGoals: (g: Goals) => request<Goals>("PUT", "/goals", g),

  putActivity: (items: DailyActivityIn[]) => request<unknown>("PUT", "/activity/daily", { items }),
  sync: (workouts: WorkoutIn[], activity: DailyActivityIn[]) =>
    request<{ workouts_saved: number; workouts_duplicate: number; activity_days_saved: number }>(
      "POST", "/sync", { workouts, activity }),

  registerDevice: (tokenStr: string, kind: "expo" | "fcm", platform: string) =>
    request<void>("POST", "/devices", { token: tokenStr, kind, platform }),
  testPush: () => request<{ devices: number }>("POST", "/notifications/test"),
};
