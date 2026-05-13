import React from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  Image,
  TouchableOpacity,
  Dimensions,
  StatusBar,
} from "react-native";
import Animated, { 
  FadeInDown, 
  FadeInUp, 
  FadeIn, 
  ZoomIn 
} from "react-native-reanimated";
import { ChevronRight, ShieldCheck, Zap, BarChart3, TrendingUp } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";

const { width, height } = Dimensions.get("window");

export const WelcomeScreen = ({ navigation }: any) => {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Background Animated Auras */}
      <Animated.View 
        entering={FadeIn.duration(2000)}
        style={[styles.aura, { top: -100, left: -50, backgroundColor: "#00e5ff15" }]} 
      />
      <Animated.View 
        entering={FadeIn.delay(500).duration(2000)}
        style={[styles.aura, { bottom: -100, right: -50, backgroundColor: "#8b5cf615" }]} 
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

      <View style={styles.content}>
        <Animated.View entering={ZoomIn.duration(1000)} style={styles.logoWrapper}>
          <View style={styles.logoGlass}>
            <Image 
              source={require("../../assets/logo.png")} 
              style={styles.logoImage} 
              resizeMode="contain" 
            />
          </View>
        </Animated.View>

        <View style={styles.textSection}>
          <Animated.View entering={FadeInDown.delay(300).duration(800)}>
            <Text style={styles.welcomeText}>Bienvenido a</Text>
            <Text style={styles.brandTitle}>PRESTAHD <Text style={styles.proText}>PRO</Text></Text>
          </Animated.View>
          
          <Animated.View entering={FadeInDown.delay(500).duration(800)}>
            <Text style={styles.description}>
              La plataforma definitiva para gestionar tus préstamos con eficiencia y estilo.
            </Text>
          </Animated.View>
        </View>

        <View style={styles.grid}>
          <FeatureCard 
            delay={700}
            icon={<TrendingUp size={20} color="#00e5ff" />}
            title="Crecimiento"
            desc="Escala tu negocio"
          />
          <FeatureCard 
            delay={850}
            icon={<ShieldCheck size={20} color="#8b5cf6" />}
            title="Seguridad"
            desc="Datos encriptados"
          />
        </View>

        <Animated.View entering={FadeInUp.delay(1100)} style={styles.buttonContainer}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.mainButton}
            onPress={() => navigation.navigate("Login")}
          >
            <LinearGradient
              colors={["#00e5ff", "#0088ff"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.gradientButton}
            >
              <Text style={styles.buttonText}>Comenzar ahora</Text>
              <View style={styles.buttonIconCircle}>
                <ChevronRight size={18} color="#05070a" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.loginLink}
            onPress={() => navigation.navigate("Login")}
          >
            <Text style={styles.loginLinkText}>
              ¿Ya tienes cuenta? <Text style={styles.loginLinkHighlight}>Entrar</Text>
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
};

const FeatureCard = ({ icon, title, desc, delay }: any) => (
  <Animated.View entering={FadeInDown.delay(delay).duration(600)} style={styles.featureCard}>
    <View style={styles.featureIconWrapper}>{icon}</View>
    <Text style={styles.featureTitle}>{title}</Text>
    <Text style={styles.featureDesc}>{desc}</Text>
  </Animated.View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#05070a",
  },
  backgroundGrid: { ...StyleSheet.absoluteFillObject, opacity: 0.03 },
  gridLineV: { position: 'absolute', height: '100%', width: 1, backgroundColor: '#00e5ff' },
  gridLineH: { position: 'absolute', width: '100%', height: 1, backgroundColor: '#00e5ff' },
  aura: {
    position: "absolute",
    width: 400,
    height: 400,
    borderRadius: 200,
  },
  content: {
    flex: 1,
    paddingHorizontal: 25,
    justifyContent: "center",
    alignItems: "center",
  },
  logoWrapper: {
    marginBottom: 40,
  },
  logoGlass: {
    width: 130,
    height: 130,
    borderRadius: 35,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#00e5ff",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  logoImage: {
    width: "75%",
    height: "75%",
  },
  textSection: {
    alignItems: "center",
    marginBottom: 40,
  },
  welcomeText: {
    color: "#00e5ff",
    fontSize: 14,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 3,
    textAlign: "center",
    marginBottom: 10,
  },
  brandTitle: {
    fontSize: 40,
    fontWeight: "900",
    color: "white",
    letterSpacing: -1,
    textAlign: "center",
  },
  proText: {
    color: "#00e5ff",
  },
  description: {
    fontSize: 16,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 15,
    lineHeight: 26,
    paddingHorizontal: 20,
    fontWeight: "500",
  },
  grid: {
    flexDirection: "row",
    gap: 15,
    marginBottom: 50,
  },
  featureCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.02)",
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
  },
  featureIconWrapper: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.03)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  featureTitle: {
    color: "white",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4,
  },
  featureDesc: {
    color: "#64748b",
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },
  buttonContainer: {
    width: "100%",
  },
  mainButton: {
    width: "100%",
    height: 65,
    borderRadius: 22,
    overflow: "hidden",
  },
  gradientButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 15,
  },
  buttonText: {
    color: "#05070a",
    fontSize: 18,
    fontWeight: "900",
  },
  buttonIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
  },
  loginLink: {
    marginTop: 25,
    alignItems: "center",
  },
  loginLinkText: {
    color: "#64748b",
    fontSize: 14,
    fontWeight: "600",
  },
  loginLinkHighlight: {
    color: "#00e5ff",
    fontWeight: "900",
  },
});
