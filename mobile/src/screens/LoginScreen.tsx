import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useAuth } from "../auth";
import { Button } from "../components/ui";
import { colors } from "../theme";

export default function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(""); setBusy(true);
    try {
      if (mode === "login") await signIn(email, password);
      else await signUp(name, email, password);
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong");
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.logo}><MaterialCommunityIcons name="run-fast" size={42} color="#fff" /></View>
        <Text style={s.brand}>FitTrack</Text>
        <Text style={s.sub}>Log workouts, hit your goals, sync your health data.</Text>

        {mode === "register" && <TextInput style={s.input} placeholder="Your name" value={name} onChangeText={setName} />}
        <TextInput style={s.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address"
          value={email} onChangeText={setEmail} />
        <TextInput style={s.input} placeholder="Password (8+ characters)" secureTextEntry value={password}
          onChangeText={setPassword} onSubmitEditing={submit} />
        {!!error && <Text style={s.error}>{error}</Text>}
        <Button title={mode === "login" ? "Log in" : "Create account"} onPress={submit} loading={busy}
          disabled={!email || !password || (mode === "register" && !name)} />
        <Button kind="ghost" style={{ marginTop: 10, borderWidth: 0 }}
          title={mode === "login" ? "New here? Create an account" : "Have an account? Log in"}
          onPress={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }} />
        {mode === "login" && <Text style={s.hint}>Demo: demo@fittrack.app / Demo1234! (after running seed.py)</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 24, paddingTop: 80, flexGrow: 1 },
  logo: { width: 84, height: 84, borderRadius: 24, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  brand: { fontSize: 32, fontWeight: "900", textAlign: "center", color: colors.text, marginTop: 14 },
  sub: { textAlign: "center", color: colors.muted, marginTop: 6, marginBottom: 28 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, fontSize: 16, marginBottom: 12 },
  error: { color: colors.red, marginBottom: 10 },
  hint: { textAlign: "center", color: colors.muted, fontSize: 12, marginTop: 18 },
});
