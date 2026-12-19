/** Offline-first writes. Anything that fails with a NetworkError is parked in a local queue and
 *  replayed through POST /sync later. The server de-duplicates by client_id, so replays are safe. */
import { api, ApiError, NetworkError } from "./api";
import { getJSON, setJSON } from "./storage";
import type { DailyActivityIn, Dashboard, Workout, WorkoutIn } from "./types";

const QUEUE_KEY = "fittrack.queue.v1";
type Queue = { workouts: WorkoutIn[]; activity: DailyActivityIn[] };
const empty = (): Queue => ({ workouts: [], activity: [] });

export const getQueue = () => getJSON<Queue>(QUEUE_KEY, empty());
export async function pendingCount() {
  const q = await getQueue();
  return q.workouts.length + q.activity.length;
}

export async function queueWorkout(w: WorkoutIn) {
  const q = await getQueue();
  q.workouts.push(w);
  await setJSON(QUEUE_KEY, q);
}
export async function queueActivity(items: DailyActivityIn[]) {
  const q = await getQueue();
  const byDay = new Map(q.activity.map((a) => [a.day, a])); // newest reading per day wins
  items.forEach((i) => byDay.set(i.day, i));
  q.activity = [...byDay.values()];
  await setJSON(QUEUE_KEY, q);
}

let flushing = false;
/** Try to push the queue. Returns how many items were delivered (0 if offline / nothing queued). */
export async function flushQueue(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  try {
    const q = await getQueue();
    const n = q.workouts.length + q.activity.length;
    if (!n) return 0;
    try {
      await api.sync(q.workouts, q.activity);
      await setJSON(QUEUE_KEY, empty());
      return n;
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) await setJSON(QUEUE_KEY, empty()); // poison batch: drop, don't block forever
      return 0;
    }
  } finally {
    flushing = false;
  }
}

/** Save a workout: online -> straight to the API; offline -> queue it. */
export async function saveWorkout(w: WorkoutIn): Promise<{ queued: boolean }> {
  try {
    await api.addWorkout(w);
    return { queued: false };
  } catch (e) {
    if (e instanceof NetworkError) {
      await queueWorkout(w);
      return { queued: true };
    }
    throw e;
  }
}

/** Network-first read with a local cache, so screens still render with no connection. */
export async function cached<T>(key: string, fetcher: () => Promise<T>): Promise<{ data: T | null; offline: boolean }> {
  try {
    const data = await fetcher();
    await setJSON(`cache.${key}`, data);
    return { data, offline: false };
  } catch (e) {
    if (e instanceof NetworkError) return { data: await getJSON<T | null>(`cache.${key}`, null), offline: true };
    throw e;
  }
}
export type { Dashboard, Workout };
