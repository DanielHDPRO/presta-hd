import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Dimensions,
  ScrollView,
} from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useAlert } from "../contexts/AlertContext";
import { Mail, Lock, Eye, EyeOff, Chrome, User, ChevronLeft, Fingerprint } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeInUp, FadeInDown, ZoomIn } from "react-native-reanimated";
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";

const { width, height } = Dimensions.get("window");

export const LoginScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { loginWithEmail, loginWithGoogle, registerWithEmail, resetPassword } = useAuth();
  const { showAlert } = useAlert();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);

  useEffect(() => {
    const checkBiometrics = async () => {
      const enabled = await AsyncStorage.getItem("userBiometricsEnabled");
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      
      if (enabled === "true" && hasHardware && isEnrolled) {
        setIsBiometricAvailable(true);
        // Automatically trigger biometrics on mount if enabled
        setTimeout(handleBiometricLogin, 500);
      }
    };
    checkBiometrics();
  }, []);

  const handleBiometricLogin = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Inicia sesión con tu huella",
        cancelLabel: "Cancelar",
        fallbackLabel: "Usar Contraseña",
        disableDeviceFallback: false,
      });

      if (result.success) {
        const storedEmail = await SecureStore.getItemAsync("user_email");
        const storedPass = await SecureStore.getItemAsync("user_password");

        if (storedEmail && storedPass) {
          setLoading(true);
          await loginWithEmail(storedEmail, storedPass);
        } else {
          showAlert({ title: "Atención", message: "Debes iniciar sesión con contraseña una vez para activar la huella.", type: "info" });
        }
      }
    } catch (error) {
      console.log("Biometric error", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async () => {
    if (mode === "login") {
      if (!email || !password)
        return showAlert({ title: "Atención", message: "Completa todos los campos", type: "warning" });
      setLoading(true);
      try {
        await loginWithEmail(email, password);
        // After successful login, if biometrics is supported, store credentials
        const enabled = await AsyncStorage.getItem("userBiometricsEnabled");
        if (enabled === "true") {
          await SecureStore.setItemAsync("user_email", email);
          await SecureStore.setItemAsync("user_password", password);
        }
      } catch (error: any) {
        showAlert({ title: "Error", message: "Credenciales incorrectas", type: "error" });
      } finally {
        setLoading(false);
      }
    } else {
      if (!email || !password || !name)
        return showAlert({ title: "Atención", message: "Completa todos los campos", type: "warning" });
      setLoading(true);
      try {
        await registerWithEmail(email, password, name);
        showAlert({ title: "¡Éxito!", message: "Cuenta creada correctamente. Bienvenido.", type: "success" });
      } catch (error: any) {
        showAlert({ title: "Error", message: "No se pudo crear la cuenta: " + error.message, type: "error" });
      } finally {
        setLoading(false);
      }
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      return showAlert({ title: "Campo Requerido", message: "Ingresa tu email para enviarte el enlace de recuperación.", type: "info" });
    }
    try {
      setLoading(true);
      await resetPassword(email);
      showAlert({ title: "Correo Enviado", message: "Revisa tu bandeja de entrada para restablecer tu contraseña.", type: "success" });
    } catch (error: any) {
      showAlert({ title: "Error", message: "No se pudo enviar el correo: " + error.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      setLoading(true);
      await loginWithGoogle();
    } catch (error: any) {
      showAlert({ title: "Error", message: "Error al conectar con Google", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#05070a", "#0b0e14", "#05070a"]} style={styles.background}>
        {/* Animated Background Elements */}
        <Animated.View 
          entering={FadeIn.duration(2000)}
          style={[styles.aura, { top: -100, right: -50, backgroundColor: "#00e5ff10" }]}
        />
        <Animated.View 
          entering={FadeIn.delay(500).duration(2000)}
          style={[styles.aura, { bottom: -100, left: -50, backgroundColor: "#8b5cf610" }]}
        />

        {/* Background Grid - Master Aesthetic */}
        <View style={styles.backgroundGrid} pointerEvents="none">
          {[...Array(8)].map((_, i) => (
            <View key={`v-${i}`} style={[styles.gridLineV, { left: `${(i + 1) * 12.5}%` }]} />
          ))}
          {[...Array(15)].map((_, i) => (
            <View key={`h-${i}`} style={[styles.gridLineH, { top: `${(i + 1) * 7}%` }]} />
          ))}
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
            showsVerticalScrollIndicator={false}
          >
            <TouchableOpacity 
              onPress={() => navigation?.goBack()} 
              style={styles.backButton}
            >
              <ChevronLeft size={24} color="white" />
            </TouchableOpacity>

            <Animated.View
              entering={FadeInDown.duration(800)}
              style={styles.card}
            >
              {/* Logo Section */}
              <View style={styles.logoContainer}>
                <Animated.View entering={ZoomIn.duration(800)} style={styles.logoGlass}>
                  <Image 
                    source={require("../../assets/logo.png")} 
                    style={styles.logoImage} 
                    resizeMode="contain" 
                  />
                </Animated.View>
                <Text style={styles.title}>{mode === "login" ? "Iniciar Sesión" : "Nueva Cuenta"}</Text>
                <Text style={styles.subtitle}>Gestiona tus préstamos con PrestaHD Pro</Text>
              </View>

              {/* Form Section */}
              <View style={styles.form}>
                {mode === "register" && (
                  <Animated.View entering={FadeInDown.delay(200)} style={styles.inputGroup}>
                    <User size={20} color={colors.primary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Nombre Completo"
                      placeholderTextColor="#64748b"
                      value={name}
                      onChangeText={setName}
                    />
                  </Animated.View>
                )}

                <Animated.View entering={FadeInDown.delay(300)} style={styles.inputGroup}>
                  <Mail size={20} color={colors.primary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Email"
                    placeholderTextColor="#64748b"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </Animated.View>

                <Animated.View entering={FadeInDown.delay(400)} style={styles.inputGroup}>
                  <Lock size={20} color={colors.primary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Contraseña"
                    placeholderTextColor="#64748b"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeBtn}
                  >
                    {showPassword ? ( mode === "register" ? null : <EyeOff size={18} color="#64748b" /> ) : ( <Eye size={18} color="#64748b" /> )}
                  </TouchableOpacity>
                </Animated.View>

                {mode === "login" && (
                  <TouchableOpacity 
                    style={styles.forgotButton}
                    onPress={handleForgotPassword}
                  >
                    <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.loginButton}
                  onPress={handleAction}
                  disabled={loading}
                >
                  <LinearGradient
                    colors={["#00e5ff", "#0088ff"]}
                    style={styles.btnGradient}
                  >
                    {loading ? (
                      <ActivityIndicator color="#05070a" />
                    ) : (
                      <Text style={styles.loginButtonText}>
                        {mode === "login" ? "Entrar" : "Registrar"}
                      </Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                <View style={styles.separator}>
                  <View style={styles.line} />
                  <Text style={styles.separatorText}>o continúa con</Text>
                  <View style={styles.line} />
                </View>

                <TouchableOpacity
                  style={styles.googleButton}
                  onPress={handleGoogle}
                >
                  <Chrome size={20} color="white" style={styles.googleIcon} />
                  <Text style={styles.googleButtonText}>Google</Text>
                </TouchableOpacity>

                {isBiometricAvailable && (
                  <TouchableOpacity
                    style={[styles.googleButton, { marginTop: 12, borderColor: colors.primary + '40' }]}
                    onPress={handleBiometricLogin}
                  >
                    <Fingerprint size={20} color={colors.primary} style={styles.googleIcon} />
                    <Text style={[styles.googleButtonText, { color: colors.primary }]}>Usar Huella</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity 
                style={styles.footer}
                onPress={() => setMode(mode === "login" ? "register" : "login")}
              >
                <Text style={styles.footerText}>
                  {mode === "login" ? "¿No tienes cuenta? " : "¿Ya tienes cuenta? "}
                  <Text style={styles.footerLink}>
                    {mode === "login" ? "Crea una ahora" : "Inicia sesión"}
                  </Text>
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </View>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: "#05070a" },
  background: { flex: 1, padding: 25 },
  backgroundGrid: { ...StyleSheet.absoluteFillObject, opacity: 0.03 },
  gridLineV: { position: 'absolute', height: '100%', width: 1, backgroundColor: '#00e5ff' },
  gridLineH: { position: 'absolute', width: '100%', height: 1, backgroundColor: '#00e5ff' },
  aura: { position: "absolute", width: 350, height: 350, borderRadius: 175 },
  flex: { flex: 1 },
  backButton: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.05)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    marginTop: Platform.OS === "ios" ? 0 : 20,
  },
  card: {
    backgroundColor: "rgba(11, 14, 20, 0.95)",
    borderRadius: 40,
    padding: 25,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
  },
  logoContainer: { alignItems: "center", marginBottom: 35 },
  logoGlass: {
    width: 85,
    height: 85,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.03)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    marginBottom: 20,
  },
  logoImage: { width: "70%", height: "70%" },
  title: {
    fontSize: 26,
    fontWeight: "900",
    color: "white",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "600",
    marginTop: 6,
    textAlign: "center",
  },
  form: { width: "100%" },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 20,
    height: 62,
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  inputIcon: { marginRight: 15 },
  input: {
    flex: 1,
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  eyeBtn: { padding: 5 },
  forgotButton: {
    alignSelf: "flex-end",
    marginBottom: 25,
    marginRight: 5,
  },
  forgotText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  loginButton: {
    height: 60,
    borderRadius: 20,
    overflow: "hidden",
  },
  btnGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loginButtonText: {
    color: "#05070a",
    fontSize: 17,
    fontWeight: "900",
  },
  separator: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 25,
  },
  line: { flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.05)" },
  separatorText: { color: "#64748b", marginHorizontal: 15, fontWeight: "600", fontSize: 12 },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
    height: 60,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  googleIcon: { marginRight: 12 },
  googleButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "800",
  },
  footer: {
    marginTop: 35,
    alignItems: "center",
  },
  footerText: {
    color: "#64748b",
    fontSize: 14,
    fontWeight: "600",
  },
  footerLink: { color: colors.primary, fontWeight: "900" },
});
