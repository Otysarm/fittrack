import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { api } from "../api";
import { Button, Card, OfflineBanner } from "../components/ui";
import { cached, flushQueue, getQueue } from "../offline";
import { colors, workoutMeta } from "../theme";
import type { Workout, WorkoutIn } from "../types";
import { timeAgo } from "../utils";

const PRIMARY = ["running", "cycling", "strength"];

export default function WorkoutLogScreen() {
  const nav = useNavigation<any>();
  const [type, setType] = useState("running");
  const [items, setItems] = useState<Workout[]>([]);
  const [queued, setQueued] = useState<WorkoutIn[]>([]);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    await flushQueue();
    const r = await cached("workouts", () => api.workouts(30));
    setItems(r.data ?? []); setOffline(r.offline);
    setQueued((await getQueue()).workouts);
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const remove = (w: Workout) =>
    Alert.alert("Delete workout?", `${w.title ?? workoutMeta[w.type]?.label} - ${w.duration_min} min`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { try { await api.deleteWorkout(w.id); void load(); } catch (e: any) { Alert.alert("Couldn't delete", e.message); } } },
    ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <Text style={s.h1}>Workout Log</Text>
      <OfflineBanner offline={offline} pending={queued.length} />

      <Text style={s.h2}>Choose Workout Type</Text>
      <View style={s.tiles}>
        {PRIMARY.map((t) => {
          const m = workoutMeta[t]; const on = type === t;
          return (
            <Pressable key={t} onPress={() => setType(t)} style={[s.tile, { backgroundColor: on ? m.soft : "#fff", borderColor: on ? m.color : colors.border }]}>
              <MaterialCommunityIcons name={m.icon as any} size={30} color={m.color} />
              <Text style={s.tileLabel}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button title="Add Manual Log" onPress={() => nav.navigate("AddWorkout", { type })} />

      <Text style={[s.h2, { marginTop: 22 }]}>Recent Activities</Text>
      {queued.map((q) => (
        <Card key={q.client_id} style={s.row}>
          <View style={[s.icon, { backgroundColor: "#FFF4D6" }]}><Ionicons name="cloud-upload-outline" size={24} color="#8A5A00" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowTitle}>{workoutMeta[q.type]?.label ?? q.type}</Text>
            <Text style={s.rowSub}>Waiting to sync - {q.duration_min} min</Text>
          </View>
        </Card>
      ))}
      {items.length === 0 && queued.length === 0 && <Text style={s.empty}>No workouts yet. Tap "Add Manual Log" to start.</Text>}
      {items.map((w) => {
        const m = workoutMeta[w.type] ?? workoutMeta.other;
        return (
          <Pressable key={w.id} onLongPress={() => remove(w)} onPress={() => remove(w)}>
            <Card style={s.row}>
              <View style={[s.icon, { backgroundColor: m.soft }]}><MaterialCommunityIcons name={m.icon as any} size={26} color={m.color} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{w.title || m.label}</Text>
                <View style={s.meta}>
                  <Ionicons name="time-outline" size={13} color={colors.muted} /><Text style={s.rowSub}>{w.duration_min} min</Text>
                  <MaterialCommunityIcons name="fire" size={14} color={colors.coral} /><Text style={s.rowSub}>{w.calories} kcal</Text>
                  {w.avg_heart_rate ? (<><Ionicons name="heart" size={13} color={colors.red} /><Text style={s.rowSub}>{w.avg_heart_rate}</Text></>) : null}
                </View>
              </View>
              <Text style={s.when}>{timeAgo(w.started_at)}</Text>
            </Card>
          </Pressable>
        );
      })}
      {items.length > 0 && <Text style={s.hint}>Tap a workout to delete it</Text>}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 24, fontWeight: "900", color: colors.text, marginBottom: 12 },
  h2: { fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 10 },
  tiles: { flexDirection: "row", gap: 10, marginBottom: 14 },
  tile: { flex: 1, borderWidth: 2, borderRadius: 18, paddingVertical: 16, alignItems: "center", gap: 8 },
  tileLabel: { fontWeight: "700", color: colors.text, fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, marginBottom: 10 },
  icon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontWeight: "800", fontSize: 16, color: colors.text },
  meta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3, flexWrap: "wrap" },
  rowSub: { color: colors.muted, fontSize: 12, marginRight: 8 },
  when: { color: colors.muted, fontSize: 12 },
  empty: { color: colors.muted, textAlign: "center", marginTop: 16 },
  hint: { color: colors.muted, textAlign: "center", fontSize: 12, marginTop: 4 },
});
