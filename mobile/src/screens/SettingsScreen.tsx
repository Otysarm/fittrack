import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { api } from "../api";
import { useAuth } from "../auth";
import { Button, Card } from "../components/ui";
import { API_BASE } from "../config";
import * as health from "../health";
import { disableHealth, enableHealth, getHealthSettings, syncHealth, type HealthSettings } from "../healthSync";
import { flushQueue, pendingCount } from "../offline";
import { registerForPush } from "../push";
import { colors } from "../theme";
import type { Goals } from "../types";

export default function SettingsScreen() {
  const { user, signOut, deleteAccount } = useAuth();
  const [hs, setHs] = useState<HealthSettings>({ enabled: false, lastSync: null });
  const [pending, setPending] = useState(0);
  const [goals, setGoals] = useState<{ steps: string; cal: string; wk: string }>({ steps: "10000", cal: "600", wk: "4" });
  const [msg, setMsg] = useState("");

  useFocusEffect(useCallback(() => {
    (async () => {
      setHs(await getHealthSettings());
      setPending(await pendingCount());
      try { const g = await api.goals(); setGoals({ steps: String(g.daily_steps), cal: String(g.daily_calories), wk: String(g.weekly_workouts) }); } catch { /* offline */ }
    })();
  }, []));

  const toggleHealth = async (on: boolean) => {
    if (!on) { await disableHealth(); setHs({ enabled: false, lastSync: null }); return; }
    const r = await enableHealth();
    if (!r.ok) return Alert.alert(health.platformName, r.message);
    await syncHealth();
    setHs(await getHealthSettings());
  };
  const syncNow = async () => {
    setMsg("Syncing...");
    try { await flushQueue(); if (hs.enabled) await syncHealth(); setMsg("Up to date"); } catch (e: any) { setMsg(e.message); }
    setPending(await pendingCount()); setHs(await getHealthSettings());
  };
  const saveGoals = async () => {
    const g: Goals = { daily_steps: parseInt(goals.steps, 10), daily_calories: parseInt(goals.cal, 10), weekly_workouts: parseInt(goals.wk, 10) };
    try { await api.saveGoals(g); Alert.alert("Goals saved"); } catch (e: any) { Alert.alert("Couldn't save goals", e.message); }
  };
  const push = async () => {
    const r = await registerForPush();
    if (r.ok) { try { await api.testPush(); } catch { /* ignore */ } }
    Alert.alert("Notifications", r.message);
  };
  const confirmDelete = () => Alert.alert("Delete account?", "This permanently removes your account and all your data.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => deleteAccount().catch((e) => Alert.alert("Error", e.message)) },
  ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <Text style={s.h1}>Settings</Text>
      <Card style={s.profile}>
        <View style={s.avatar}><Text style={s.avatarText}>{user?.name?.[0]?.toUpperCase()}</Text></View>
        <View><Text style={s.name}>{user?.name}</Text><Text style={s.muted}>{user?.email}</Text></View>
      </Card>

      <Text style={s.h2}>Health Integrations</Text>
      <Card>
        <View style={s.rowBetween}>
          <View style={s.rowLeft}>
            <View style={[s.iconBox, { backgroundColor: "#FDECEF" }]}>
              <Ionicons name={Platform.OS === "ios" ? "heart" : "fitness"} size={22} color={colors.red} />
            </View>
            <View>
              <Text style={s.rowTitle}>{health.platformName}</Text>
              <Text style={s.muted}>{health.isSimulated ? "Simulated data (build the dev app for the real thing)" : "Steps & active calories"}</Text>
            </View>
          </View>
          <Switch value={hs.enabled} onValueChange={toggleHealth} trackColor={{ true: colors.teal }} />
        </View>
        <View style={s.syncBox}>
          <MaterialCommunityIcons name="sync" size={18} color={colors.primary} />
          <Text style={s.syncText}>
            {hs.enabled ? `Automatic syncing is on${hs.lastSync ? ` - last: ${new Date(hs.lastSync).toLocaleTimeString()}` : ""}` : "Turn on to sync steps and calories automatically."}
          </Text>
        </View>
      </Card>

      <Text style={s.h2}>Offline Data Sync</Text>
      <Card>
        <Text style={s.rowTitle}>{pending ? `${pending} item${pending > 1 ? "s" : ""} waiting to upload` : "Everything is synced"}</Text>
        <Text style={[s.muted, { marginVertical: 6 }]}>Workouts logged without a connection are saved on your phone and uploaded automatically.</Text>
        <Button title="Sync now" kind="ghost" onPress={syncNow} />
        {!!msg && <Text style={[s.muted, { textAlign: "center", marginTop: 8 }]}>{msg}</Text>}
      </Card>

      <Text style={s.h2}>Weekly & Daily Goals</Text>
      <Card>
        <Field label="Daily steps" value={goals.steps} onChange={(v) => setGoals({ ...goals, steps: v })} />
        <Field label="Daily active calories (kcal)" value={goals.cal} onChange={(v) => setGoals({ ...goals, cal: v })} />
        <Field label="Workouts per week" value={goals.wk} onChange={(v) => setGoals({ ...goals, wk: v })} />
        <Button title="Save goals" onPress={saveGoals} />
      </Card>

      <Text style={s.h2}>Notifications</Text>
      <Card>
        <Text style={[s.muted, { marginBottom: 10 }]}>Get a push when you reach a goal.</Text>
        <Button title="Enable & send test notification" kind="ghost" onPress={push} />
      </Card>

      <Button title="Log out" kind="ghost" onPress={signOut} style={{ marginTop: 6 }} />
      <Button title="Delete account" kind="danger" onPress={confirmDelete} style={{ marginTop: 10 }} />
      <Text style={s.footer}>Server: {API_BASE}</Text>
    </ScrollView>
  );
}

const Field = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <View style={{ marginBottom: 10 }}>
    <Text style={s.fieldLabel}>{label}</Text>
    <TextInput style={s.input} keyboardType="number-pad" value={value} onChangeText={onChange} />
  </View>
);

const s = StyleSheet.create({
  h1: { fontSize: 24, fontWeight: "900", color: colors.text, marginBottom: 12 },
  h2: { fontSize: 15, fontWeight: "800", color: colors.text, marginTop: 8, marginBottom: 8 },
  profile: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "800" },
  name: { fontSize: 17, fontWeight: "800", color: colors.text },
  muted: { color: colors.muted, fontSize: 12 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  iconBox: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontWeight: "800", color: colors.text, fontSize: 15 },
  syncBox: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: colors.primarySoft, borderRadius: 12, padding: 10, marginTop: 12 },
  syncText: { flex: 1, color: colors.primary, fontSize: 12 },
  fieldLabel: { fontSize: 12, color: colors.muted, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 16, backgroundColor: "#fff" },
  footer: { textAlign: "center", color: colors.muted, fontSize: 11, marginTop: 16 },
});
