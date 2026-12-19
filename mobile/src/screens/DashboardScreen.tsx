import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { api } from "../api";
import { useAuth } from "../auth";
import { MiniBars, Ring } from "../components/Charts";
import { Card, OfflineBanner } from "../components/ui";
import { syncHealth } from "../healthSync";
import { cached, flushQueue, pendingCount } from "../offline";
import { colors, workoutMeta } from "../theme";
import type { Dashboard } from "../types";
import { fmt, localDate } from "../utils";

export default function DashboardScreen() {
  const { user } = useAuth();
  const nav = useNavigation<any>();
  const [data, setData] = useState<Dashboard | null>(null);
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    await flushQueue();                       // 1. deliver anything saved while offline
    try { await syncHealth(); } catch { /* health is optional */ }   // 2. pull steps/calories from the health platform
    const r = await cached("dashboard", () => api.dashboard(localDate()));   // 3. fetch fresh numbers (or cached copy)
    setData(r.data); setOffline(r.offline); setPending(await pendingCount());
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const week = data?.week_workouts_by_type ?? {};
  const weekIcons = Object.entries(week).slice(0, 3);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={s.wrap}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <View style={s.header}>
        <View style={s.avatar}><Text style={s.avatarText}>{user?.name?.[0]?.toUpperCase() ?? "?"}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={s.hello}>Welcome back</Text>
          <Text style={s.name}>{user?.name}</Text>
        </View>
        <Ionicons name="notifications-outline" size={24} color={colors.text} />
      </View>

      <OfflineBanner offline={offline} pending={pending} />

      <Card style={{ backgroundColor: colors.mint, borderColor: "#BFE8DE" }}>
        <Text style={s.cardTitle}>Daily Goals</Text>
        <View style={{ alignItems: "center", marginTop: 4 }}>
          <Ring pct={data?.steps.pct ?? 0}>
            <Text style={s.small}>Step count</Text>
            <Text style={s.big}>{fmt(data?.steps.current ?? 0)}<Text style={s.bigMuted}>/{fmt(data?.steps.target ?? 10000)}</Text></Text>
          </Ring>
        </View>
        <View style={s.calRow}>
          <MaterialCommunityIcons name="fire" size={22} color={colors.coral} />
          <Text style={s.calLabel}>Active calories</Text>
          <Text style={s.calValue}>{fmt(data?.calories.current ?? 0)}<Text style={s.bigMuted}>/{fmt(data?.calories.target ?? 600)} kcal</Text></Text>
        </View>
      </Card>

      <Card>
        <View style={s.rowBetween}>
          <Text style={s.cardTitle}>Workouts This Week</Text>
          <Text style={s.link} onPress={() => nav.navigate("Log")}>See all</Text>
        </View>
        <Text style={s.muted}>{data?.weekly.workouts.current ?? 0} of {data?.weekly.workouts.target ?? 4} workouts done</Text>
        <View style={s.iconRow}>
          {weekIcons.length === 0 && <Text style={s.muted}>No workouts yet - log your first one!</Text>}
          {weekIcons.map(([type, n]) => {
            const m = workoutMeta[type] ?? workoutMeta.other;
            return (
              <View key={type} style={{ alignItems: "center" }}>
                <View style={[s.iconBox, { backgroundColor: m.soft }]}>
                  <MaterialCommunityIcons name={m.icon as any} size={28} color={m.color} />
                  {n > 1 && <View style={s.badge}><Text style={s.badgeText}>{n}</Text></View>}
                </View>
                <Text style={s.iconLabel}>{m.label}</Text>
              </View>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={s.cardTitle}>Progress Charts</Text>
        <View style={s.chartRow}>
          <View style={s.chartBox}>
            <Text style={s.small}>Calories</Text>
            <MiniBars values={(data?.last7 ?? []).map((p) => p.calories)} color={colors.orange} />
          </View>
          <View style={s.chartBox}>
            <Text style={s.small}>Steps</Text>
            <MiniBars values={(data?.last7 ?? []).map((p) => p.steps)} color={colors.teal} />
          </View>
        </View>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 16, paddingTop: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 20, fontWeight: "800" },
  hello: { color: colors.muted, fontSize: 12 },
  name: { fontSize: 18, fontWeight: "800", color: colors.text },
  cardTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  small: { color: colors.muted, fontSize: 13 },
  big: { fontSize: 30, fontWeight: "900", color: colors.text, marginTop: 2 },
  bigMuted: { fontSize: 16, fontWeight: "600", color: colors.muted },
  calRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#ffffffaa", borderRadius: 14, padding: 12, marginTop: 4 },
  calLabel: { flex: 1, color: colors.text, fontWeight: "600" },
  calValue: { fontSize: 20, fontWeight: "800", color: colors.text },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { color: colors.primary, fontWeight: "700" },
  muted: { color: colors.muted, marginTop: 4 },
  iconRow: { flexDirection: "row", gap: 22, marginTop: 14 },
  iconBox: { width: 62, height: 62, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  iconLabel: { marginTop: 6, fontSize: 12, color: colors.text },
  badge: { position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  chartRow: { flexDirection: "row", gap: 12, marginTop: 10 },
  chartBox: { flex: 1, backgroundColor: "#F6F9FD", borderRadius: 14, padding: 12, gap: 8 },
});
