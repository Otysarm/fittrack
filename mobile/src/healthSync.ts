import { api, NetworkError } from "./api";
import * as health from "./health";
import { queueActivity } from "./offline";
import { getJSON, setJSON } from "./storage";
import { daysAgo } from "./utils";

const KEY = "health.settings";
export type HealthSettings = { enabled: boolean; lastSync: string | null };
export const getHealthSettings = () => getJSON<HealthSettings>(KEY, { enabled: false, lastSync: null });

export async function enableHealth(): Promise<{ ok: boolean; message?: string }> {
  if (!(await health.isAvailable())) return { ok: false, message: `${health.platformName} isn't available on this device.` };
  if (!(await health.requestPermissions())) return { ok: false, message: "Permission was not granted." };
  await setJSON(KEY, { enabled: true, lastSync: null });
  return { ok: true };
}
export const disableHealth = async () => setJSON(KEY, { enabled: false, lastSync: null });

/** Read the last few days from the health platform and upload them. Offline -> goes to the queue. */
export async function syncHealth(daysBack = 7): Promise<number> {
  const s = await getHealthSettings();
  if (!s.enabled) return 0;
  const days = Array.from({ length: daysBack }, (_, i) => daysAgo(daysBack - 1 - i));
  const items = (await health.readDays(days)).map((d) => ({
    day: d.day, steps: d.steps, active_calories: d.activeCalories, source: health.sourceId,
  }));
  try {
    await api.putActivity(items);
  } catch (e) {
    if (e instanceof NetworkError) await queueActivity(items);
    else throw e;
  }
  await setJSON(KEY, { enabled: true, lastSync: new Date().toISOString() });
  return items.length;
}
