import { useFonts } from "expo-font";
import { Stack } from "expo-router";

import { useState } from "react";
import { ActivityIndicator, LogBox, StyleSheet, View } from "react-native";
import Splash from "../components/splash";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { ThemeProvider, useTheme } from "../context/ThemeContext";

function AppContent({
  showSplash,
  onSplashFinish,
}: {
  showSplash: boolean;
  onSplashFinish: () => void;
}) {
  const { theme } = useTheme();
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#168BFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack
        screenOptions={{
          headerShown: false,
          statusBarStyle: theme === "dark" ? "light" : "dark",
        }}
      />

      {showSplash && (
        <View style={StyleSheet.absoluteFill}>
          <Splash onFinish={onSplashFinish} />
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  LogBox.ignoreAllLogs();

  const [loaded] = useFonts({
    "Oswald-Bold": require("../../assets/fonts/Oswald-Bold.ttf"),
    "Oswald-Medium": require("../../assets/fonts/Oswald-Medium.ttf"),
    "Oswald-Regular": require("../../assets/fonts/Oswald-Regular.ttf"),
  });

  const [showSplash, setShowSplash] = useState(true);

  if (!loaded) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#168BFF" />
      </View>
    );
  }

  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent
          showSplash={showSplash}
          onSplashFinish={() => setShowSplash(false)}
        />
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#061326",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#061326",
  },
});
