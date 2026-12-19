import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { api } from "./api";

/** Ask permission, get a push token and register it with the backend. Returns a human-readable result. */
export async function registerForPush(): Promise<{ ok: boolean; message: string }> {
  if (Platform.OS === "web") return { ok: false, message: "Push notifications need the iOS/Android app." };
  if (!Device.isDevice) return { ok: false, message: "Push needs a physical device." };
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Goals & reminders", importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return { ok: false, message: "Notification permission was denied." };

    if (Platform.OS === "android" && process.env.EXPO_PUBLIC_PUSH_PROVIDER === "fcm") {
      // Straight Firebase Cloud Messaging token (backend sends with firebase-admin)
      const t = await Notifications.getDevicePushTokenAsync();
      await api.registerDevice(String(t.data), "fcm", "android");
    } else {
      // Expo push token (Expo relays through FCM / APNs) - simplest path
      const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
      const t = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
      await api.registerDevice(t.data, "expo", Platform.OS);
    }
    return { ok: true, message: "Notifications enabled." };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Could not register for notifications." };
  }
}
