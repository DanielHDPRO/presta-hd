import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  SafeAreaView,
  Linking,
  StatusBar,
  Animated,
  Platform,
} from "react-native";
import {
  Crown,
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  Zap,
  Shield,
  Rocket,
  Star,
  Clock,
  Gift,
  MessageCircle,
  Users,
  BarChart3,
  Lock,
  Infinity,
  Bell,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";

const { width } = Dimensions.get("window");

export const MembershipScreen = ({ navigation }: any) => {
  const { profile } = useAuth();
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors, theme), [colors, theme]);
  const adminPhone = "51993857248";

  // Animations
  const crownAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.4)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  const [selectedPlan, setSelectedPlan] = useState<string>("3 Meses");

  useEffect(() => {
    // Crown entrance animation
    Animated.spring(scaleAnim, {
      toValue: 1,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();

    // Floating animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(crownAnim, {
          toValue: -8,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(crownAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Glow pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.4,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const calculateDaysLeft = (expiry: any) => {
    if (!expiry) return 0;
    const expiryTime = expiry?.seconds
      ? expiry.seconds * 1000
      : new Date(expiry).getTime();
    const diff = expiryTime - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  const daysLeft = calculateDaysLeft(profile?.subscriptionExpiresAt);
  const isPro = profile?.isPro ?? false;

  const trialProgress = Math.min(1, Math.max(0, (7 - daysLeft) / 7));

  const contactAdmin = (plan: string) => {
    const msg = `Hola! Quiero activar el Plan *${plan}* de PrestaHD Pro 🚀\n\nMi ID de usuario: ${profile?.uid || "N/A"}\n\n¿Cómo procedo con el pago?`;
    const url = `whatsapp://send?phone=${adminPhone}&text=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() =>
      Linking.openURL(
        `https://wa.me/${adminPhone}?text=${encodeURIComponent(msg)}`
      )
    );
  };

  const plans = [
    {
      id: "1 Mes",
      title: "MENSUAL",
      price: "29.99",
      savings: "",
      color: "#00e5ff",
      popular: false,
      icon: Zap,
      desc: "Perfecto para comenzar",
    },
    {
      id: "3 Meses",
      title: "TRIMESTRAL",
      price: "79.99",
      savings: "Ahorra S/ 10",
      color: "#a855f7",
      popular: true,
      icon: Star,
      desc: "El más elegido por gestores",
    },
    {
      id: "6 Meses",
      title: "SEMESTRAL",
      price: "149.99",
      savings: "Ahorra S/ 30",
      color: "#f59e0b",
      popular: false,
      icon: Crown,
      desc: "Máximo ahorro y control",
    },
  ];

  const features = [
    { icon: Users, text: "Clientes ilimitados" },
    { icon: BarChart3, text: "Reportes en tiempo real" },
    { icon: Lock, text: "Seguridad con PIN" },
    { icon: Bell, text: "Alertas de vencimiento" },
    { icon: MessageCircle, text: "Recibos por WhatsApp" },
    { icon: Rocket, text: "Backup en la nube" },
    { icon: Shield, text: "Datos 100% privados" },
    { icon: Infinity, text: "Soporte prioritario" },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
      <LinearGradient
        colors={[theme === "dark" ? "#09001a" : colors.card, colors.background, colors.background]}
        style={StyleSheet.absoluteFill}
      />

      {/* Purple glow top */}
      <Animated.View
        style={[
          styles.glowTop,
          {
            opacity: glowAnim,
          },
        ]}
      />

      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          >
            <ArrowLeft size={22} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>MEMBRESÍA PRO</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* ── Hero Section ── */}
          <View style={styles.heroSection}>
            <Animated.View
              style={[
                styles.crownWrapper,
                {
                  transform: [
                    { translateY: crownAnim },
                    { scale: scaleAnim },
                  ],
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.crownGlow,
                  { opacity: glowAnim },
                ]}
              />
              <LinearGradient
                colors={["#7c3aed", "#a855f7", "#c084fc"]}
                style={styles.crownCircle}
              >
                <Crown size={44} color="white" />
              </LinearGradient>
            </Animated.View>

            <Text style={styles.heroTitle}>
              PrestaHD <Text style={{ color: "#a855f7" }}>Pro</Text>
            </Text>
            <Text style={styles.heroSubtitle}>
              Gestiona tu negocio con herramientas de nivel profesional
            </Text>
          </View>

          {/* ── Trial / Status Card ── */}
          {!isPro ? (
            <View style={styles.trialCard}>
              <LinearGradient
                colors={["#7c3aed20", "#a855f710"]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <View style={styles.trialHeader}>
                <View style={styles.trialBadge}>
                  <Gift size={14} color="#a855f7" />
                  <Text style={styles.trialBadgeText}>PRUEBA GRATUITA</Text>
                </View>
                <View
                  style={[
                    styles.daysChip,
                    { borderColor: daysLeft < 3 ? "#ef4444" : "#a855f7" },
                  ]}
                >
                  <Clock
                    size={12}
                    color={daysLeft < 3 ? "#ef4444" : "#a855f7"}
                  />
                  <Text
                    style={[
                      styles.daysChipText,
                      { color: daysLeft < 3 ? "#ef4444" : "#a855f7" },
                    ]}
                  >
                    {daysLeft} DÍAS
                  </Text>
                </View>
              </View>

              <Text style={styles.trialTitle}>
                {daysLeft > 0
                  ? "Tu prueba está activa"
                  : "Tu prueba ha terminado"}
              </Text>
              <Text style={styles.trialSub}>
                {daysLeft > 0
                  ? `Tienes ${daysLeft} días para explorar PrestaHD Pro.`
                  : "Elige un plan y continúa sin interrupciones."}
              </Text>

              {/* Progress bar */}
              <View style={styles.progressContainer}>
                <View style={styles.progressBg}>
                  <LinearGradient
                    colors={
                      daysLeft < 3
                        ? ["#ef4444", "#f97316"]
                        : ["#7c3aed", "#a855f7"]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                      styles.progressFill,
                      { width: `${trialProgress * 100}%` as any },
                    ]}
                  />
                </View>
                <View style={styles.progressLabels}>
                  <Text style={styles.progressLabel}>Inicio</Text>
                  <Text style={styles.progressLabel}>7 días</Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.proCard}>
              <LinearGradient
                colors={["#00c28820", "#00e5ff10"]}
                style={StyleSheet.absoluteFill}
              />
              <CheckCircle2 size={30} color="#00c288" />
              <View style={{ flex: 1, marginLeft: 15 }}>
                <Text style={styles.proCardTitle}>PLAN ACTIVO ✓</Text>
                <Text style={styles.proCardSub}>
                  {daysLeft} días restantes
                </Text>
              </View>
            </View>
          )}

          {/* ── Plan Selector ── */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Elige tu Plan</Text>
            <Text style={styles.sectionSub}>Cancela en cualquier momento</Text>
          </View>

          <View style={styles.plansRow}>
            {plans.map((plan) => {
              const isSelected = selectedPlan === plan.id;
              const PlanIcon = plan.icon;
              return (
                <TouchableOpacity
                  key={plan.id}
                  onPress={() => setSelectedPlan(plan.id)}
                  activeOpacity={0.85}
                  style={[
                    styles.planChip,
                    isSelected && {
                      borderColor: plan.color,
                      backgroundColor: plan.color + "15",
                    },
                  ]}
                >
                  {plan.popular && (
                    <View
                      style={[
                        styles.popularBadge,
                        { backgroundColor: plan.color },
                      ]}
                    >
                      <Text style={styles.popularBadgeText}>POPULAR</Text>
                    </View>
                  )}
                  <PlanIcon
                    size={20}
                    color={isSelected ? plan.color : colors.subtext}
                  />
                  <Text
                    style={[
                      styles.planChipTitle,
                      isSelected && { color: plan.color },
                    ]}
                  >
                    {plan.title}
                  </Text>
                  <Text
                    style={[
                      styles.planChipPrice,
                      isSelected && { color: "white" },
                    ]}
                  >
                    S/ {plan.price}
                  </Text>
                  {plan.savings ? (
                    <View
                      style={[
                        styles.savingsBadge,
                        { backgroundColor: plan.color + "20" },
                      ]}
                    >
                      <Text style={[styles.savingsText, { color: plan.color }]}>
                        {plan.savings}
                      </Text>
                    </View>
                  ) : (
                    <View style={{ height: 22 }} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* ── CTA Button ── */}
          <View style={styles.ctaContainer}>
            {(() => {
              const active = plans.find((p) => p.id === selectedPlan)!;
              return (
                <TouchableOpacity
                  onPress={() => contactAdmin(selectedPlan)}
                  activeOpacity={0.88}
                  style={styles.ctaBtn}
                >
                  <LinearGradient
                    colors={[active.color, active.color + "cc"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.ctaGradient}
                  >
                    <MessageCircle size={22} color="#fff" />
                    <Text style={styles.ctaBtnText}>
                      ACTIVAR VÍA WHATSAPP
                    </Text>
                    <ChevronRight size={22} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>
              );
            })()}
            <Text style={styles.ctaHint}>
              Te contactaremos en menos de 5 minutos ⚡
            </Text>
          </View>

          {/* ── Features Grid ── */}
          <View style={styles.featuresSection}>
            <Text style={styles.featuresTitle}>
              Todo incluido en tu plan 🎁
            </Text>
            <View style={styles.featuresGrid}>
              {features.map((f, i) => {
                const FIcon = f.icon;
                return (
                  <View key={i} style={styles.featureItem}>
                    <LinearGradient
                      colors={["#a855f720", "#7c3aed10"]}
                      style={styles.featureIconWrap}
                    >
                      <FIcon size={20} color="#a855f7" />
                    </LinearGradient>
                    <Text style={styles.featureText}>{f.text}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* ── Footer ── */}
          <View style={styles.footerSection}>
            <Shield size={16} color="#30363d" />
            <Text style={styles.footerText}>
              Pago seguro · Activación inmediata · Sin contratos
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const getStyles = (colors: any, theme: string) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  glowTop: {
    position: "absolute",
    top: -60,
    alignSelf: "center",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "#7c3aed",
    // blur-like effect via shadow
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 80,
    shadowOpacity: 1,
    elevation: 30,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 15 : 10,
    paddingBottom: 10,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.text + "10",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 3,
  },
  scrollContent: { paddingBottom: 60 },

  // Hero
  heroSection: { alignItems: "center", paddingTop: 10, paddingBottom: 30 },
  crownWrapper: { position: "relative", marginBottom: 20 },
  crownGlow: {
    position: "absolute",
    top: -20,
    left: -20,
    right: -20,
    bottom: -20,
    borderRadius: 80,
    backgroundColor: "#a855f7",
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 40,
    shadowOpacity: 1,
  },
  crownCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 20,
  },
  heroTitle: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: -1,
    marginBottom: 10,
  },
  heroSubtitle: {
    color: colors.subtext,
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 22,
  },

  // Trial card
  trialCard: {
    marginHorizontal: 20,
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
    borderColor: "#a855f730",
    backgroundColor: colors.card,
    overflow: "hidden",
    marginBottom: 30,
  },
  trialHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  trialBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#a855f715",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#a855f730",
  },
  trialBadgeText: {
    color: "#a855f7",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  daysChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  daysChipText: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  trialTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 6,
  },
  trialSub: {
    color: colors.subtext,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  progressContainer: { gap: 8 },
  progressBg: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  progressLabel: {
    color: colors.subtext,
    fontSize: 10,
    fontWeight: "700",
  },

  // Pro card
  proCard: {
    marginHorizontal: 20,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "#00c28840",
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    marginBottom: 30,
  },
  proCardTitle: { color: "#00c288", fontSize: 16, fontWeight: "900" },
  proCardSub: { color: colors.subtext, fontSize: 13, marginTop: 2 },

  // Section header
  sectionHeader: { paddingHorizontal: 22, marginBottom: 18 },
  sectionTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  sectionSub: {
    color: colors.subtext,
    fontSize: 13,
    marginTop: 4,
  },

  // Plans
  plansRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 24,
  },
  planChip: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    gap: 6,
    position: "relative",
    overflow: "hidden",
  },
  popularBadge: {
    position: "absolute",
    top: 8,
    right: -18,
    paddingHorizontal: 20,
    paddingVertical: 3,
    transform: [{ rotate: "35deg" }],
  },
  popularBadgeText: {
    color: "white",
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  planChipTitle: {
    color: colors.subtext,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },
  planChipPrice: {
    color: colors.subtext,
    fontSize: 15,
    fontWeight: "900",
  },
  savingsBadge: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  savingsText: {
    fontSize: 9,
    fontWeight: "800",
  },

  // CTA
  ctaContainer: { paddingHorizontal: 20, marginBottom: 36 },
  ctaBtn: {
    height: 62,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 14,
  },
  ctaGradient: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  ctaBtnText: {
    color: "white",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 1,
  },
  ctaHint: {
    color: colors.subtext,
    fontSize: 12,
    textAlign: "center",
    marginTop: 12,
  },

  // Features
  featuresSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  featuresTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 18,
    textAlign: "center",
  },
  featuresGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
  },
  featureItem: {
    width: (width - 60) / 2,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#a855f715",
  },
  featureIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  featureText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
    flexWrap: "wrap",
  },

  // Footer
  footerSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 30,
  },
  footerText: {
    color: colors.subtext,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
});
