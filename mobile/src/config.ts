import Constants from "expo-constants";
import { Platform } from "react-native";

/** Where the FastAPI server lives. Override with EXPO_PUBLIC_API_URL (needed for a deployed build).
 *  In development it is worked out automatically:
 *   - web / iOS simulator -> localhost
 *   - Android emulator    -> 10.0.2.2 (the emulator's alias for your laptop)
 *   - real phone (Expo Go)-> the laptop's LAN IP, taken from the Expo dev server address */
function apiBase(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, "");
  if (Platform.OS === "web") return "http://localhost:8000";
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  if (host) return `http://${host}:8000`;
  return Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000";
}

export const API_BASE = apiBase();
export const API = `${API_BASE}/api/v1`;
