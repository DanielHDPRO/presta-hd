import React, { createContext, useContext, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeMode = "light" | "dark" | "system";

interface ThemeContextType {
  theme: "light" | "dark";
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  colors: typeof DarkColors;
}

const LightColors = {
  background:   "#f0f2f5",
  card:         "#ffffff",
  cardElevated: "#f8f9fa",
  surface:      "#e9ecef",
  text:         "#111827",
  subtext:      "#6b7280",
  onPrimary:    "#ffffff",
  primary:      "#00b07a",
  secondary:    "#7c3aed",
  accent:       "#0284c7",
  danger:       "#dc2626",
  success:      "#059669",
  warning:      "#d97706",
  border:       "#e2e8f0",
  separator:    "#f1f5f9",
  input:        "#f8fafc",
  inputBorder:  "#cbd5e1",
  placeholder:  "#94a3b8",
  header:       "#ffffff",
  drawer:       "#ffffff",
  tabBar:       "#ffffff",
  iconInactive: "#9ca3af",
  shadow:       "#000000",
};

const DarkColors = {
  background:   "#05070a",
  card:         "#0d1117",
  cardElevated: "#0f1923",
  surface:      "#1a2030",
  glass:        "rgba(13, 17, 23, 0.85)",
  text:         "#e6edf3",
  subtext:      "#8b949e",
  onPrimary:    "#05070a",
  primary:      "#00e5ff",
  primaryDim:   "#00e5ff20",
  primaryGlow:  "#00e5ff40",
  secondary:    "#a78bfa",
  secondaryDim: "#a78bfa20",
  accent:       "#00c288",
  danger:       "#f85149",
  dangerDim:    "#f8514920",
  success:      "#3fb950",
  successDim:   "#3fb95020",
  warning:      "#e3b341",
  warningDim:   "#e3b34120",
  border:       "#21262d",
  borderGlow:   "#00e5ff15",
  separator:    "#161b22",
  input:        "#0d1117",
  inputBorder:  "#30363d",
  placeholder:  "#484f58",
  header:       "#05070a",
  drawer:       "#0d1117",
  tabBar:       "#0d1117",
  iconInactive: "#6b7280",
  shadow:       "#00e5ff",
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("dark");
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const loadMode = async () => {
      const saved = await AsyncStorage.getItem("themeMode");
      if (saved) setModeState(saved as ThemeMode);
    };
    loadMode();
  }, []);

  useEffect(() => {
    if (mode === "system") {
      setTheme(systemColorScheme || "dark");
    } else {
      setTheme(mode);
    }
  }, [mode, systemColorScheme]);

  const setMode = async (newMode: ThemeMode) => {
    setModeState(newMode);
    await AsyncStorage.setItem("themeMode", newMode);
  };

  const colors = theme === "light" ? LightColors : DarkColors;

  return (
    <ThemeContext.Provider value={{ theme, mode, setMode, colors }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
};
