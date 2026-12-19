export const colors = {
  primary: "#0B4A9E", primarySoft: "#E8F0FB",
  teal: "#14B8A6", tealSoft: "#E3F7F4", mint: "#DDF5EF",
  orange: "#F59E0B", orangeSoft: "#FEF3DC",
  coral: "#F97316", red: "#E5484D",
  bg: "#F3F6FB", card: "#FFFFFF", border: "#E3E9F2",
  text: "#0F1B2D", muted: "#6B7A90",
};

export const workoutMeta: Record<string, { label: string; icon: string; color: string; soft: string; met: number }> = {
  running: { label: "Running", icon: "run", color: "#14B8A6", soft: "#E3F7F4", met: 9.8 },
  cycling: { label: "Cycling", icon: "bike", color: "#F59E0B", soft: "#FEF3DC", met: 7.5 },
  strength: { label: "Strength", icon: "dumbbell", color: "#F97316", soft: "#FFEBDD", met: 5 },
  swimming: { label: "Swimming", icon: "swim", color: "#3B82F6", soft: "#E1ECFE", met: 8 },
  walking: { label: "Walking", icon: "walk", color: "#8B5CF6", soft: "#EEE8FD", met: 3.5 },
  yoga: { label: "Yoga", icon: "yoga", color: "#EC4899", soft: "#FCE7F3", met: 3 },
  other: { label: "Other", icon: "arm-flex", color: "#64748B", soft: "#EDF0F4", met: 5 },
};
export const allTypes = Object.keys(workoutMeta);
