import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "../api";
import { LineChart } from "../components/Charts";
import { Card, OfflineBanner, ProgressBar } from "../components/ui";
import { cached, flushQueue } from "../offline";
import { colors } from "../theme";
import type { Progress } from "../types";
import { fmt, localDate } from "../utils";

const TABS = [{ id: "day", label: "Day" }, { id: "week", label: "Week" }, { id: "month", label: "Month" }];
const HINT: Record<string, string> = { day: "Last 7 days", week: "Last 8 weeks (totals)", month: "Last 6 months (totals)" };

export default function ProgressScreen() {
  const [period, setPeriod] = useState("day");
  const [data, setData] = useState<Progress | null>(null);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (p: string) => {
    await flushQueue();
    const r = await cached(`progress.${p}`, () => api.progress(p, localDate()));
    setData(r.data); setOffline(r.offline);
  }, []);
  useFocusEffect(useCallback(() => { void load(period); }, [load, period]));

  const ws = data?.weekly_status;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(period); setRefreshing(false); }} />}>
      <Text style={s.h1}>Progress Center</Text>
      <OfflineBanner offline={offline} pending={0} />
      <View style={s.seg}>
        {TABS.map((t) => (
          <Pressable key={t.id} style={[s.segItem, period === t.id && s.segOn]} onPress={() => setPeriod(t.id)}>
            <Text style={[s.segText, period === t.id && { color: "#fff" }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <Card>
        <Text style={s.cardTitle}>Progress Chart</Text>
        <Text style={s.muted}>{HINT[period]}</Text>
        <LineChart points={data?.points ?? []} />
        <View style={s.totals}>
          <Total label="Steps" value={fmt(data?.totals.steps ?? 0)} />
          <Total label="Calories" value={fmt(data?.totals.calories ?? 0)} />
          <Total label="Workouts" value={String(data?.totals.workouts ?? 0)} />
          <Total label="Minutes" value={fmt(data?.totals.minutes ?? 0)} />
        </View>
      </Card>

      <Card>
        <Text style={s.cardTitle}>Weekly Goal Status</Text>
        <Text style={[s.muted, { marginBottom: 12 }]}>This week, Monday to Sunday</Text>
        <ProgressBar label="Workouts" color={colors.primary} pct={ws?.workouts.pct ?? 0}
          value={`${ws?.workouts.current ?? 0} / ${ws?.workouts.target ?? 0}`} />
        <ProgressBar label="Calories" color={colors.coral} pct={ws?.calories.pct ?? 0}
          value={`${fmt(ws?.calories.current ?? 0)} / ${fmt(ws?.calories.target ?? 0)} kcal`} />
        <ProgressBar label="Steps" color={colors.teal} pct={ws?.steps.pct ?? 0}
          value={`${fmt(ws?.steps.current ?? 0)} / ${fmt(ws?.steps.target ?? 0)}`} />
      </Card>
    </ScrollView>
  );
}

const Total = ({ label, value }: { label: string; value: string }) => (
  <View style={{ alignItems: "center", flex: 1 }}>
    <Text style={s.totalValue}>{value}</Text>
    <Text style={s.muted}>{label}</Text>
  </View>
);

const s = StyleSheet.create({
  h1: { fontSize: 24, fontWeight: "900", color: colors.text, marginBottom: 12 },
  seg: { flexDirection: "row", backgroundColor: "#E4EAF4", borderRadius: 22, padding: 3, marginBottom: 14 },
  segItem: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 20 },
  segOn: { backgroundColor: colors.primary },
  segText: { fontWeight: "700", color: colors.muted },
  cardTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  muted: { color: colors.muted, fontSize: 12, marginTop: 2 },
  totals: { flexDirection: "row", marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 },
  totalValue: { fontWeight: "800", fontSize: 16, color: colors.text },
});
