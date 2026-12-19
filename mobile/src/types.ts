export type User = { id: number; email: string; name: string };
export type Workout = {
  id: number; client_id: string | null; type: string; title: string | null; duration_min: number;
  calories: number; distance_km: number | null; avg_heart_rate: number | null; notes: string | null;
  source: string; started_at: string; day: string;
};
export type WorkoutIn = {
  client_id: string; type: string; title?: string | null; duration_min: number; calories: number;
  distance_km?: number | null; notes?: string | null; started_at: string; source?: string;
};
export type DailyActivityIn = { day: string; steps: number; active_calories: number; source: string };
export type Goals = { daily_steps: number; daily_calories: number; weekly_workouts: number };
export type Metric = { current: number; target: number; pct: number };
export type Point = { date: string; label: string; steps: number; calories: number; workouts: number; minutes: number };
export type WeeklyStatus = { workouts: Metric; calories: Metric; steps: Metric };
export type Dashboard = {
  date: string; steps: Metric; calories: Metric; weekly: WeeklyStatus;
  week_workouts_by_type: Record<string, number>; recent_workouts: Workout[]; last7: Point[];
};
export type Progress = { period: string; points: Point[]; totals: Omit<Point, "date" | "label">; weekly_status: WeeklyStatus };
