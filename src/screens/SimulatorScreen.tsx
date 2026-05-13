import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Dimensions,
  Linking,
  Platform,
  StatusBar,
} from "react-native";
import {
  Calculator,
  TrendingUp,
  Calendar,
  Wallet,
  ArrowRight,
  Menu,
  Share2,
  MessageCircle,
  Percent,
  Coins,
  ChevronDown,
  Sun,
  CalendarDays,
  CalendarRange,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { useAlert } from "../contexts/AlertContext";
import { useTheme } from "../contexts/ThemeContext";

import { LoanService, PaymentFrequency } from "../services/LoanService";

const { width } = Dimensions.get("window");

export const SimulatorScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const { showAlert } = useAlert();
  
  const [amount, setAmount] = useState("1000");
  const [interest, setInterest] = useState("20");
  const [duration, setDuration] = useState("24");
  const [frequency, setFrequency] = useState<PaymentFrequency>("diario");

  const numAmount = parseFloat(amount) || 0;
  const numInterest = parseFloat(interest) || 0;
  const numDuration = parseInt(duration) || 1;

  const totalInterest = numAmount * (numInterest / 100);
  const totalAmount = numAmount + totalInterest;
  const installment = numDuration > 0 ? totalAmount / numDuration : 0;
  
  const endDate = useMemo(() => {
    return LoanService.calculateEndDate(new Date(), numDuration, frequency);
  }, [numDuration, frequency]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: "PEN",
      minimumFractionDigits: 2,
    }).format(val);
  };

  const handleShare = () => {
    const message =
      `*Simulación de Préstamo - PrestaHD*\n\n` +
      `💰 *Capital:* ${formatCurrency(numAmount)}\n` +
      `📈 *Interés:* ${numInterest}%\n` +
      `📅 *Cuotas:* ${numDuration} (${frequency})\n` +
      `💳 *Monto Cuota:* ${formatCurrency(installment)}\n` +
      `🏁 *Total a Pagar:* ${formatCurrency(totalAmount)}\n\n` +
      `_Generado por PrestaHD Pro_`;

    const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
    Linking.openURL(url).catch(() => {
      showAlert({ title: "Error", message: "Asegúrate de tener WhatsApp instalado", type: "error" });
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={colors.background} />
      
      {/* Header Premium */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation?.openDrawer()} style={styles.headerBtn}>
          <Menu size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Calculator size={20} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={styles.headerTitle}>Simulador Pro</Text>
        </View>
        <TouchableOpacity style={styles.headerBtn} onPress={handleShare}>
          <Share2 size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInUp.delay(100)} style={styles.mainCard}>
          <Text style={styles.sectionTitle}>Configuración del Préstamo</Text>
          
          <View style={styles.inputRow}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>CAPITAL</Text>
              <View style={styles.inputWrapper}>
                <Coins size={18} color={colors.primary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
            </View>
          </View>

          <View style={styles.inputRow}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>INTERÉS (%)</Text>
              <View style={styles.inputWrapper}>
                <Percent size={18} color={colors.primary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={interest}
                  onChangeText={setInterest}
                  keyboardType="numeric"
                  placeholder="20"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
            </View>
            <View style={[styles.inputGroup, { marginLeft: 12 }]}>
              <Text style={styles.inputLabel}>CUOTAS</Text>
              <View style={styles.inputWrapper}>
                <Calendar size={18} color={colors.primary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={duration}
                  onChangeText={setDuration}
                  keyboardType="numeric"
                  placeholder="24"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
            </View>
          </View>

          <Text style={styles.inputLabel}>FRECUENCIA DE PAGO</Text>
          <View style={styles.frequencyGrid}>
            {(["diario", "semanal", "quincenal", "mensual"] as PaymentFrequency[]).map((f) => {
              const Icon = f === 'diario' ? Sun : f === 'semanal' ? Calendar : f === 'quincenal' ? CalendarDays : CalendarRange;
              return (
                <TouchableOpacity
                  key={f}
                  onPress={() => setFrequency(f)}
                  style={[
                    styles.freqButton,
                    frequency === f && styles.freqButtonActive,
                  ]}
                >
                  <Icon size={14} color={frequency === f ? '#00e5ff' : colors.subtext} style={{ marginBottom: 4 }} />
                  <Text
                    style={[
                      styles.freqButtonText,
                      frequency === f && styles.freqTextActive,
                    ]}
                  >
                    {f.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)} style={styles.resultsWrapper}>
          <Text style={styles.sectionTitle}>Resumen de Simulación</Text>
          
          <LinearGradient
            colors={['#00e5ff', '#12a5ff']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.mainResultCard}
          >
            <View style={styles.mainResultHeader}>
              <View style={[styles.iconCircle, { backgroundColor: theme === 'dark' ? 'white' : colors.primary }]}>
                <Wallet size={24} color={theme === 'dark' ? "#00e5ff" : 'white'} />
              </View>
              <Text style={styles.mainResultLabel}>CUOTA ESTIMADA</Text>
            </View>
            <Text style={styles.mainResultValue}>{formatCurrency(installment)}</Text>
            <View style={styles.solidPillRow}>
              <View style={[styles.solidPill, { backgroundColor: 'white', borderColor: 'white' }]}>
                <Text style={[styles.solidPillText, { color: '#00e5ff' }]}>COBRO {frequency.toUpperCase()}</Text>
              </View>
              <View style={[styles.solidPill, { backgroundColor: 'rgba(255,255,255,0.2)', borderColor: 'rgba(255,255,255,0.4)' }]}>
                <Text style={[styles.solidPillText, { color: 'white' }]}>TERMINA: {endDate}</Text>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>TOTAL A PAGAR</Text>
              <Text style={styles.statValue}>{formatCurrency(totalAmount)}</Text>
              <View style={[styles.miniBadge, { backgroundColor: '#00e5ff20' }]}>
                <TrendingUp size={12} color="#00e5ff" />
                <Text style={[styles.miniBadgeText, { color: '#00e5ff' }]}>Interés incluido</Text>
              </View>
            </View>
            
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>INTERÉS NETO</Text>
              <Text style={[styles.statValue, { color: '#00c288' }]}>{formatCurrency(totalInterest)}</Text>
              <View style={[styles.miniBadge, { backgroundColor: '#00c28820' }]}>
                <Percent size={12} color="#00c288" />
                <Text style={[styles.miniBadgeText, { color: '#00c288' }]}>Rentabilidad: {numInterest}%</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity 
            style={styles.shareBtnWrapper} 
            activeOpacity={0.8}
            onPress={handleShare}
          >
            <LinearGradient
              colors={['#25d366', '#128c7e']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.shareButton}
            >
              <MessageCircle size={22} color="white" />
              <Text style={styles.shareButtonText}>Enviar Cotización por WhatsApp</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: colors.background 
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 12,
    paddingBottom: 16,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.cardElevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.5,
  },
  scrollContent: { 
    padding: 16,
    paddingBottom: 40 
  },
  mainCard: {
    backgroundColor: colors.card,
    borderRadius: 32,
    padding: 24,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 24,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 16,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  inputRow: { 
    flexDirection: "row", 
    marginBottom: 16 
  },
  inputGroup: { 
    flex: 1 
  },
  inputLabel: {
    color: colors.subtext,
    fontSize: 10,
    fontWeight: "900",
    marginBottom: 8,
    letterSpacing: 1,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    height: 58,
    paddingHorizontal: 16,
  },
  inputIcon: {
    marginRight: 10,
    opacity: 0.7,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  frequencyGrid: { 
    flexDirection: "row", 
    flexWrap: "wrap", 
    gap: 8 
  },
  freqButton: {
    flex: 1,
    minWidth: "45%",
    height: 58,
    backgroundColor: colors.background,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 10,
  },
  freqButtonActive: { 
    backgroundColor: colors.primaryDim, 
    borderColor: colors.primary 
  },
  freqButtonText: { 
    color: colors.subtext, 
    fontSize: 11, 
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  freqTextActive: { 
    color: colors.primary 
  },
  resultsWrapper: {
    gap: 12,
  },
  mainResultCard: {
    borderRadius: 28,
    padding: 24,
    marginBottom: 16,
  },
  mainResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  mainResultLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  mainResultValue: {
    color: 'white',
    fontSize: 42,
    fontWeight: '900',
    marginBottom: 10,
    letterSpacing: -1,
  },
  solidPillRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  solidPill: { 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderRadius: 8, 
    borderWidth: 1, 
    alignSelf: 'flex-start' 
  },
  solidPillText: { fontSize: 10, fontWeight: "900" },
  statsGrid: { 
    flexDirection: "row", 
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    padding: 20,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  statLabel: {
    color: colors.subtext,
    fontSize: 10,
    fontWeight: "900",
    marginBottom: 10,
    letterSpacing: 1,
  },
  statValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 12,
  },
  miniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    gap: 4,
    borderWidth: 1,
  },
  miniBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  shareBtnWrapper: {
    width: '100%',
  },
  shareButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 64,
    borderRadius: 20,
    gap: 12,
    shadowColor: "#25d366",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  shareButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: "900",
  },
});
