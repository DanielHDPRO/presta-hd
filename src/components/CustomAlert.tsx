import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Dimensions,
} from "react-native";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react-native";
import Animated, { 
  FadeIn, 
  FadeOut, 
  ZoomIn, 
  ZoomOut 
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../contexts/ThemeContext";

const { width } = Dimensions.get("window");

export type AlertType = "success" | "error" | "info" | "warning";

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: "default" | "cancel" | "destructive";
}

interface CustomAlertProps {
  visible: boolean;
  title: string;
  message: string;
  type?: AlertType;
  onClose: () => void;
  /** Simple confirm/cancel mode */
  onConfirm?: () => void;
  /** Multi-button mode — overrides onConfirm */
  buttons?: AlertButton[];
}

export const CustomAlert: React.FC<CustomAlertProps> = ({
  visible,
  title,
  message,
  type = "info",
  onClose,
  onConfirm,
  buttons,
}) => {
  const { colors } = useTheme();
  if (!visible) return null;

  const getIcon = () => {
    switch (type) {
      case "success":
        return <CheckCircle2 size={36} color="#00e5ff" />;
      case "error":
        return <AlertCircle size={36} color="#ef4444" />;
      case "warning":
        return <AlertTriangle size={36} color="#f59e0b" />;
      default:
        return <Info size={36} color="#00e5ff" />;
    }
  };

  const getAccentColor = () => {
    switch (type) {
      case "success": return "#00e5ff";
      case "error":   return "#ef4444";
      case "warning": return "#f59e0b";
      default:        return "#00e5ff";
    }
  };

  const getGradientColors = (): [string, string] => {
    switch (type) {
      case "success": return ["#00e5ff", "#8b5cf6"];
      case "error":   return ["#ef4444", "#991b1b"];
      case "warning": return ["#f59e0b", "#d97706"];
      default:        return ["#00e5ff", "#3b82f6"];
    }
  };

  const accent = getAccentColor();

  /* ---- build button list ---- */
  const renderButtons = () => {
    // Multi-button mode
    if (buttons && buttons.length > 0) {
      return buttons.map((btn, idx) => {
        const isCancel = btn.style === "cancel";
        const isDestructive = btn.style === "destructive";

        if (isCancel) {
          return (
            <TouchableOpacity
              key={idx}
              style={styles.cancelButton}
              onPress={() => { btn.onPress?.(); onClose(); }}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>{btn.text}</Text>
            </TouchableOpacity>
          );
        }

        if (isDestructive) {
          return (
            <TouchableOpacity
              key={idx}
              style={[styles.actionButton, { borderColor: "#ef4444", backgroundColor: "#ef444415" }]}
              onPress={() => { btn.onPress?.(); onClose(); }}
              activeOpacity={0.7}
            >
              <Text style={[styles.actionButtonText, { color: "#ef4444" }]}>{btn.text}</Text>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity
            key={idx}
            style={[styles.actionButton, { borderColor: accent + "60", backgroundColor: accent + "15" }]}
            onPress={() => { btn.onPress?.(); onClose(); }}
            activeOpacity={0.7}
          >
            <Text style={[styles.actionButtonText, { color: accent }]}>{btn.text}</Text>
          </TouchableOpacity>
        );
      });
    }

    // Simple confirm mode
    return (
      <>
        <TouchableOpacity
          style={styles.button}
          onPress={onConfirm || onClose}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={getGradientColors()}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.buttonGradient}
          >
            <Text style={styles.buttonText}>
              {onConfirm ? "Confirmar" : "Entendido"}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        {onConfirm && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>Cancelar</Text>
          </TouchableOpacity>
        )}
      </>
    );
  };

  return (
    <Modal transparent visible={visible} animationType="none" statusBarTranslucent>
      <Animated.View
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(200)}
        style={styles.overlay}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />

        <Animated.View
          entering={ZoomIn.duration(300).springify()}
          exiting={ZoomOut.duration(200)}
          style={[styles.cardContainer, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
            {/* Accent top bar */}
            <LinearGradient
              colors={getGradientColors()}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topBar}
            />

            <View style={[styles.iconContainer, { borderColor: accent + "30", backgroundColor: accent + "10" }]}>
              <Animated.View entering={ZoomIn.delay(150)}>
                {getIcon()}
              </Animated.View>
            </View>

            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.message, { color: colors.subtext }]}>{message}</Text>

            <View style={styles.buttonContainer}>
              {renderButtons()}
            </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    paddingHorizontal: 24,
  },
  cardContainer: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: 1,
    elevation: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 28,
    paddingTop: 24,
    alignItems: "center",
  },
  topBar: {
    height: 4,
    width: "100%",
  },
  cardGradient: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    paddingTop: 24,
    alignItems: "center",
  },
  iconContainer: {
    marginBottom: 18,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: "#f0f6fc",
    marginBottom: 8,
    textAlign: "center",
    letterSpacing: -0.3,
  },
  message: {
    fontSize: 14,
    color: "#8b949e",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  buttonContainer: {
    width: "100%",
    gap: 10,
  },
  /* Gradient primary button */
  button: {
    width: "100%",
    height: 52,
    borderRadius: 16,
    overflow: "hidden",
  },
  buttonGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  /* Outline action button (multi-button mode) */
  actionButton: {
    width: "100%",
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  /* Cancel / ghost button */
  cancelButton: {
    width: "100%",
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#6b7280",
    fontSize: 14,
    fontWeight: "700",
  },
});
