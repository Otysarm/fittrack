import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const native = Platform.OS !== "web";

/** The login token lives in the OS keychain/keystore on phones (AsyncStorage on web). */
export const secure = {
  get: (k: string) => (native ? SecureStore.getItemAsync(k) : AsyncStorage.getItem(k)),
  set: (k: string, v: string) => (native ? SecureStore.setItemAsync(k, v) : AsyncStorage.setItem(k, v)),
  del: (k: string) => (native ? SecureStore.deleteItemAsync(k) : AsyncStorage.removeItem(k)),
};

export async function getJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export const setJSON = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));
export const removeKey = (key: string) => AsyncStorage.removeItem(key);
