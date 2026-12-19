/** Fallback health source for Expo Go / web / simulators: believable, deterministic demo numbers.
 *  Real implementations live in health.ios.ts (HealthKit) and health.android.ts (Health Connect);
 *  Metro picks the right file per platform automatically. */
export type DayData = { day: string; steps: number; activeCalories: number };

export const platformName = "Demo data";
export const sourceId = "manual";
export const isSimulated = true;

export async function isAvailable() { return true; }
export async function requestPermissions() { return true; }

export async function readDays(days: string[]): Promise<DayData[]> {
  return days.map((day) => {
    let h = 0;
    for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const steps = 5500 + (h % 6500);
    return { day, steps, activeCalories: Math.round(steps * 0.05) };
  });
}
