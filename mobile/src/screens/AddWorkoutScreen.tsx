import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { Button } from "../components/ui";
import { saveWorkout } from "../offline";
import { allTypes, colors, workoutMeta } from "../theme";
import { toLocalISO, uuid } from "../utils";

const HAS_DISTANCE = ["running", "cycling", "walking", "swimming"];

export default function AddWorkoutScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const [type, setType] = useState<string>(route.params?.type ?? "running");
  const [duration, setDuration] = useState("30");
  const [calories, setCalories] = useState("");
  const [distance, setDistance] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const mins = parseInt(duration, 10) || 0;
  const estimate = Math.round(workoutMeta[type].met * 70 * (mins / 60)); // MET x 70 kg x hours
  const calValue = calories ? parseInt(calories, 10) : estimate;

  const save = async () => {
    if (mins < 1 || mins > 1440) return Alert.alert("Check the duration", "Enter between 1 and 1440 minutes.");
    setBusy(true);
    try {
      const { queued } = await saveWorkout({
        client_id: uuid(), type, duration_min: mins, calories: calValue,
        distance_km: distance && HAS_DISTANCE.includes(type) ? parseFloat(distance) : null,
        notes: notes.trim() || null, started_at: toLocalISO(), source: "manual",
      });
      if (queued) Alert.alert("Saved offline", "No connection - your workout will upload automatically when you're back online.");
      nav.goBack();
    } catch (e: any) {
      Alert.alert("Couldn't save", e.message);
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Type</Text>
        <View style={s.chips}>
          {allTypes.map((t) => {
            const m = workoutMeta[t]; const on = t === type;
            return (
              <Pressable key={t} onPress={() => setType(t)} style={[s.chip, on && { backgroundColor: m.soft, borderColor: m.color }]}>
                <MaterialCommunityIcons name={m.icon as any} size={18} color={m.color} />
                <Text style={s.chipText}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={s.label}>Duration (minutes)</Text>
        <TextInput style={s.input} keyboardType="number-pad" value={duration} onChangeText={setDuration} />
        <Text style={s.label}>Calories burned (optional)</Text>
        <TextInput style={s.input} keyboardType="number-pad" value={calories} onChangeText={setCalories}
          placeholder={`Estimated: ${estimate} kcal`} />
        {HAS_DISTANCE.includes(type) && (<>
          <Text style={s.label}>Distance in km (optional)</Text>
          <TextInput style={s.input} keyboardType="decimal-pad" value={distance} onChangeText={setDistance} placeholder="e.g. 5.2" />
        </>)}
        <Text style={s.label}>Notes (optional)</Text>
        <TextInput style={[s.input, { height: 80 }]} multiline value={notes} onChangeText={setNotes} placeholder="How did it feel?" />
        <Button title="Save workout" onPress={save} loading={busy} style={{ marginTop: 8 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  label: { fontWeight: "700", color: colors.text, marginBottom: 6, marginTop: 14 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, fontSize: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, backgroundColor: "#fff" },
  chipText: { fontWeight: "600", color: colors.text },
});
