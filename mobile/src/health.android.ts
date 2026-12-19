/** Android Health Connect via react-native-health-connect (Google Fit's replacement - the Fit APIs are
 *  being turned down in 2026). Needs a development build on a device/emulator with Health Connect. */
import { aggregateRecord, getSdkStatus, initialize, requestPermission, SdkAvailabilityStatus } from "react-native-health-connect";

export type DayData = { day: string; steps: number; activeCalories: number };
export const platformName = "Health Connect";
export const sourceId = "health_connect";
export const isSimulated = false;

export async function isAvailable() {
  return (await getSdkStatus()) === SdkAvailabilityStatus.SDK_AVAILABLE;
}

export async function requestPermissions() {
  if (!(await initialize())) return false;
  const granted = await requestPermission([
    { accessType: "read", recordType: "Steps" },
    { accessType: "read", recordType: "ActiveCaloriesBurned" },
  ]);
  return granted.length > 0;
}

export async function readDays(days: string[]): Promise<DayData[]> {
  const out: DayData[] = [];
  for (const day of days) {
    const [y, m, d] = day.split("-").map(Number);
    const start = new Date(y, m - 1, d, 0, 0, 0, 0);
    const timeRangeFilter = {
      operator: "between" as const,
      startTime: start.toISOString(),
      endTime: new Date(start.getTime() + 86400000 - 1).toISOString(),
    };
    // aggregateRecord de-duplicates overlapping sources (phone + watch) for us
    const steps = await aggregateRecord({ recordType: "Steps", timeRangeFilter });
    const kcal = await aggregateRecord({ recordType: "ActiveCaloriesBurned", timeRangeFilter });
    out.push({
      day,
      steps: Math.round(steps.COUNT_TOTAL ?? 0),
      activeCalories: Math.round(kcal.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? 0),
    });
  }
  return out;
}
