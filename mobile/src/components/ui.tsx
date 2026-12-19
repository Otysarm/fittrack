import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors } from "../theme";

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ title, onPress, loading, kind = "primary", disabled, style }: {
  title: string; onPress: () => void; loading?: boolean; kind?: "primary" | "ghost" | "danger"; disabled?: boolean; style?: ViewStyle;
}) {
  const bg = kind === "primary" ? colors.primary : kind === "danger" ? "#FDECEC" : "transparent";
  const fg = kind === "primary" ? "#fff" : kind === "danger" ? colors.red : colors.primary;
  return (
    <Pressable onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        borderWidth: kind === "ghost" ? 1 : 0, borderColor: colors.border }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function ProgressBar({ pct, color, label, value }: { pct: number; color: string; label: string; value: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={s.rowBetween}>
        <Text style={s.barLabel}>{label}</Text>
        <Text style={s.barValue}>{value}</Text>
      </View>
      <View style={s.track}><View style={[s.fill, { width: `${Math.min(100, Math.max(2, pct))}%`, backgroundColor: color }]} /></View>
    </View>
  );
}

export function OfflineBanner({ pending, offline }: { pending: number; offline: boolean }) {
  if (!offline && !pending) return null;
  return (
    <View style={s.banner}>
      <Ionicons name="cloud-offline-outline" size={16} color="#8A5A00" />
      <Text style={s.bannerText}>
        {offline ? "Offline - showing saved data. " : ""}{pending ? `${pending} item${pending > 1 ? "s" : ""} waiting to sync.` : ""}
      </Text>
    </View>
  );
}

export const Title = ({ children }: { children: React.ReactNode }) => <Text style={s.title}>{children}</Text>;

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  btn: { height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  btnText: { fontSize: 16, fontWeight: "700" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  barLabel: { color: colors.text, fontWeight: "600", fontSize: 14 },
  barValue: { color: colors.muted, fontSize: 13 },
  track: { height: 10, borderRadius: 6, backgroundColor: "#E8EDF5", overflow: "hidden" },
  fill: { height: 10, borderRadius: 6 },
  banner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#FFF4D6", padding: 10, borderRadius: 12, marginBottom: 12 },
  bannerText: { color: "#8A5A00", fontSize: 13, flex: 1 },
  title: { fontSize: 18, fontWeight: "800", color: colors.text, marginBottom: 10 },
});
