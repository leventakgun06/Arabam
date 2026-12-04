import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "dark" | "light";

export const DARK_COLORS = {
  background: "#061326",
  surface: "#0D2039",
  surfaceLight: "#142B49",
  primary: "#168BFF",
  text: "#FFFFFF",
  muted: "#91A4BD",
  border: "#1C3859",
  icon: "#FFFFFF",
};

export const LIGHT_COLORS = {
  background: "#F2F6FC",
  surface: "#FFFFFF",
  surfaceLight: "#E8F0FA",
  primary: "#2694FF", // E8F0FA
  text: "#172B45",
  muted: "#687D98",
  border: "#D7E2F0",
  icon: "#FFFFFF",
};

export type ThemeColors = typeof DARK_COLORS;

interface ThemeContextType {
  theme: ThemeMode;
  colors: ThemeColors;
  setTheme: (mode: ThemeMode) => Promise<void>;
  isThemeLoaded: boolean;
}

const THEME_STORAGE_KEY = "@arabam/theme";

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);

        if (savedTheme === "dark" || savedTheme === "light") {
          setThemeState(savedTheme);
        }
      } catch (error) {
        console.warn("Tema tercihi yüklenemedi:", error);
      } finally {
        setIsThemeLoaded(true);
      }
    };

    loadTheme();
  }, []);

  const setTheme = async (mode: ThemeMode) => {
    setThemeState(mode);

    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (error) {
      console.warn("Tema tercihi kaydedilemedi:", error);
    }
  };

  const colors = theme === "dark" ? DARK_COLORS : LIGHT_COLORS;

  return (
    <ThemeContext.Provider
      value={{
        theme,
        colors,
        setTheme,
        isThemeLoaded,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme, ThemeProvider içerisinde kullanılmalıdır.");
  }

  return context;
}
