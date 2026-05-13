import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { Lock, Delete, ChevronLeft, Fingerprint } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../contexts/ThemeContext";
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from "@react-native-async-storage/async-storage";
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSequence, 
  withTiming, 
  withRepeat,
  withSpring,
  ZoomIn
} from "react-native-reanimated";

interface PinLockScreenProps {
  onSuccess: () => void;
  correctPin: string;
}

export const PinLockScreen = ({ onSuccess, correctPin }: PinLockScreenProps) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const [pin, setPin] = useState("");
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
  const shake = useSharedValue(0);

  useEffect(() => {
    const checkBiometrics = async () => {
      try {
        const enabled = await AsyncStorage.getItem("userBiometricsEnabled");
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        
        console.log("PinLock Biometrics Check:", { enabled, hasHardware, isEnrolled });

        if (enabled === "true" && hasHardware && isEnrolled) {
          setIsBiometricAvailable(true);
        }
      } catch (e) {
        console.log("Check biometrics error", e);
      }
    };
    checkBiometrics();
  }, []);

  const handleBiometricAuth = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Desbloquea PrestaHD Pro",
        cancelLabel: "Cancelar",
        fallbackLabel: "Usar PIN",
        disableDeviceFallback: false,
      });

      if (result.success) {
        onSuccess();
      } else {
        console.log("Biometric auth failed", result);
      }
    } catch (error: any) {
      console.error("Biometric auth error", error);
      // Fallback: stay on PIN screen
    }
  };

  const shakeStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: shake.value }],
    };
  });

  const handlePress = (num: string) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      
      if (newPin.length === 4) {
        if (newPin === correctPin) {
          onSuccess();
        } else {
          // Shake animation on error
          shake.value = withSequence(
            withTiming(-10, { duration: 50 }),
            withRepeat(withTiming(10, { duration: 50 }), 3, true),
            withTiming(0, { duration: 50 })
          );
          setTimeout(() => setPin(""), 500);
        }
      }
    }
  };

  const handleDelete = () => {
    setPin(pin.slice(0, -1));
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={["#05070a", "#0b0e14"]} style={StyleSheet.absoluteFill} />
      
      {/* Background Decorative Elements */}
      <View style={[styles.aura, { top: -100, right: -50, backgroundColor: colors.primary + "10" }]} />
      <View style={[styles.aura, { bottom: -100, left: -50, backgroundColor: "#8b5cf610" }]} />

      <StatusBar barStyle="light-content" />
      
      <View style={styles.header}>
        <Animated.View entering={ZoomIn.duration(800)} style={styles.logoGlass}>
          <Lock size={32} color={colors.primary} />
        </Animated.View>
        <Text style={styles.title}>Seguridad</Text>
        <Text style={styles.subTitle}>Ingresa tu PIN de 4 dígitos</Text>
      </View>

      <Animated.View style={[styles.dotsContainer, shakeStyle]}>
        {[1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[
              styles.dot,
              pin.length >= i && styles.dotActive
            ]}
          >
             {pin.length >= i && <View style={styles.dotInner} />}
          </View>
        ))}
      </Animated.View>

      <View style={styles.keypad}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
          <TouchableOpacity
            key={num}
            activeOpacity={0.7}
            style={styles.key}
            onPress={() => handlePress(num.toString())}
          >
            <Text style={styles.keyText}>{num}</Text>
          </TouchableOpacity>
        ))}
        
        {isBiometricAvailable ? (
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.key, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "30" }]}
            onPress={handleBiometricAuth}
          >
            <Fingerprint size={28} color={colors.primary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.keyEmpty} />
        )}

        <TouchableOpacity
          activeOpacity={0.7}
          style={styles.key}
          onPress={() => handlePress("0")}
        >
          <Text style={styles.keyText}>0</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          style={styles.key}
          onPress={handleDelete}
        >
          <Delete size={24} color="#ef4444" />
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Acceso restringido para personal autorizado</Text>
      </View>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#05070a",
    justifyContent: "center",
    alignItems: "center",
  },
  aura: { 
    position: "absolute", 
    width: 300, 
    height: 300, 
    borderRadius: 150,
    opacity: 0.5,
  },
  header: {
    alignItems: "center",
    marginBottom: 60,
  },
  logoGlass: {
    width: 80,
    height: 80,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.03)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: -0.5,
  },
  subTitle: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 8,
    fontWeight: "600",
  },
  dotsContainer: {
    flexDirection: "row",
    gap: 24,
    marginBottom: 70,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.02)",
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + "10",
  },
  dotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  keypad: {
    width: "85%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  key: {
    width: "28%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    margin: "2.5%",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  keyEmpty: {
    width: "28%",
    aspectRatio: 1,
    margin: "2.5%",
  },
  keyText: {
    fontSize: 26,
    fontWeight: "700",
    color: "#ffffff",
  },
  footer: {
    position: "absolute",
    bottom: 50,
  },
  footerText: {
    color: "#475569",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.5,
  },
});
