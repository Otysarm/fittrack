import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "./src/auth";
import { flushQueue } from "./src/offline";
import AddWorkoutScreen from "./src/screens/AddWorkoutScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import LoginScreen from "./src/screens/LoginScreen";
import ProgressScreen from "./src/screens/ProgressScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import WorkoutLogScreen from "./src/screens/WorkoutLogScreen";
import { colors } from "./src/theme";

if (Platform.OS !== "web") {
  // Show pushes as banners even while the app is open
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const icons: Record<string, [string, string]> = {
  Home: ["home", "home-outline"], Log: ["list", "list-outline"],
  Progress: ["stats-chart", "stats-chart-outline"], Settings: ["person", "person-outline"],
};

function Tabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: "#94A3B8",
      tabBarShowLabel: false, tabBarStyle: { height: 62, paddingTop: 6 },
      tabBarIcon: ({ focused, color }) => <Ionicons name={(icons[route.name][focused ? 0 : 1]) as any} size={24} color={color} />,
    })}>
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Log" component={WorkoutLogScreen} />
      <Tab.Screen name="Progress" component={ProgressScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function Root() {
  const { user, loading } = useAuth();

  // Whenever the app returns to the foreground, try to upload anything saved offline.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active" && user) void flushQueue(); });
    return () => sub.remove();
  }, [user]);

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (!user) return <LoginScreen />;
  return (
    <NavigationContainer theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.bg } }}>
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="AddWorkout" component={AddWorkoutScreen}
          options={{ title: "Add Workout", presentation: "modal" }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const app = (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  );
  // On a laptop browser, render inside a phone-sized column (handy for screenshots)
  if (Platform.OS === "web") {
    return (
      <View style={s.webOuter}>
        <View style={s.webPhone}>{app}</View>
      </View>
    );
  }
  return app;
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  webOuter: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#CBD5E1", height: "100vh" as any },
  webPhone: { width: "100%", maxWidth: 420, height: "100%", maxHeight: 880, backgroundColor: colors.bg, overflow: "hidden", borderRadius: 28 },
});
