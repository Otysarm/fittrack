/** Apple HealthKit via react-native-health. Needs a development build (not Expo Go) on a real iPhone/simulator. */
import AppleHealthKit from "react-native-health";

export type DayData = { day: string; steps: number; activeCalories: number };
export const platformName = "Apple Health";
export const sourceId = "apple_health";
export const isSimulated = false;

const HK: any = AppleHealthKit;
const permissions = {
  permissions: { read: [HK.Constants.Permissions.Steps, HK.Constants.Permissions.ActiveEnergyBurned], write: [] },
};

export const isAvailable = () =>
  new Promise<boolean>((res) => HK.isAvailable((err: unknown, ok: boolean) => res(!err && !!ok)));

export const requestPermissions = () =>
  new Promise<boolean>((res) => HK.initHealthKit(permissions, (err: unknown) => res(!err)));

const startOf = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
};

export async function readDays(days: string[]): Promise<DayData[]> {
  const out: DayData[] = [];
  for (const day of days) {
    const start = startOf(day);
    const end = new Date(start.getTime() + 86400000 - 1);
    const steps = await new Promise<number>((res) =>
      HK.getStepCount({ date: start.toISOString() }, (e: unknown, r: any) => res(e || !r ? 0 : Math.round(r.value))));
    const kcal = await new Promise<number>((res) =>
      HK.getActiveEnergyBurned({ startDate: start.toISOString(), endDate: end.toISOString() },
        (e: unknown, r: any[]) => res(e || !r ? 0 : Math.round(r.reduce((s, x) => s + x.value, 0)))));
    out.push({ day, steps, activeCalories: kcal });
  }
  return out;
}
