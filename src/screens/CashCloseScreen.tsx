import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  StatusBar,
} from "react-native";
import {
  Wallet,
  ArrowRight,
  TrendingUp,
  Users,
  CheckCircle2,
  AlertCircle,
  Menu,
  ChevronRight,
  Share2,
  FileText,
  Smartphone,
} from "lucide-react-native";
import { Share } from "react-native";
import ViewShot from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { DailyReport } from "../components/DailyReport";
import { DailyReceipt } from "../components/DailyReceipt";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useAlert } from "../contexts/AlertContext";
import { db, auth } from "../firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
} from "@react-native-firebase/firestore";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

export const CashCloseScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [loading, setLoading] = useState(true);
  const [baseCash, setBaseCash] = useState("");
  const [expenses, setExpenses] = useState("");
  
  const [totalCollected, setTotalCollected] = useState(0);
  const [totalYape, setTotalYape] = useState(0);
  const [totalInterbank, setTotalInterbank] = useState(0);
  const [totalCash, setTotalCash] = useState(0);
  
  const [totalLoansIssued, setTotalLoansIssued] = useState(0);
  
  const [manualYape, setManualYape] = useState("");
  const [manualInterbank, setManualInterbank] = useState("");
  const [manualCash, setManualCash] = useState("");
  const [manualCollected, setManualCollected] = useState("");
  const [manualLoans, setManualLoans] = useState("");
  const [portfolioBalance, setPortfolioBalance] = useState(0);
  const [todayPayments, setTodayPayments] = useState<any[]>([]);
  const [overdueClients, setOverdueClients] = useState<any[]>([]);
  const viewShotRef = React.useRef<any>(null);
  const ticketRef = React.useRef<any>(null);
  
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const today = new Date().toISOString().split("T")[0];

    // 1. Today's Payments (RECOJO, YAPE, EFECTIVO)
    const qPayments = query(
      collection(db, "payments"),
      where("ownerId", "==", targetUid),
      where("date", "==", today),
    );

    const unsubPayments = onSnapshot(qPayments, (snap) => {
      let total = 0;
      let yape = 0;
      let interbank = 0;
      let cash = 0;
      
      snap.docs.forEach(doc => {
        const p = doc.data();
        const amt = p.amount || 0;
        total += amt;
        const method = (p.method || "").toLowerCase();
        if (method === "yape") yape += amt;
        else if (method === "interbank") interbank += amt;
        else cash += amt;
      });
      
      setTotalCollected(total);
      setTotalYape(yape);
      setTotalInterbank(interbank);
      setTotalCash(cash);
      setLoading(false);
    });

    // 2. Today's New Loans (PRESTAMOS)
    const qLoans = query(
      collection(db, "loans"),
      where("ownerId", "==", targetUid),
    );

    const unsubLoans = onSnapshot(qLoans, (snap) => {
      const todayPrefix = new Date().toISOString().split("T")[0];
      const allLoans = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      
      const newLoansToday = allLoans.filter((l: any) => {
        const startStr = l.startDate || "";
        return startStr.startsWith(todayPrefix);
      });
      
      const totalIssued = newLoansToday.reduce((acc, l: any) => acc + (l.amount || 0), 0);
      setTotalLoansIssued(totalIssued);

      // Calculate Portfolio Balance
      const activeLoans = allLoans.filter((l: any) => l.status === "active" || l.status === "defaulted");
      const totalPortfolio = activeLoans.reduce((acc, l: any) => acc + (l.balance || 0), 0);
      setPortfolioBalance(totalPortfolio);

      // Safe calculation of overdue clients
      const todayDate = new Date();
      const todayStr = todayDate.toISOString().split("T")[0];
      const overdue: any[] = [];
      
      activeLoans.forEach((l: any) => {
        try {
          const schedule = Array.isArray(l.schedule) ? l.schedule : [];
          const overdueInstallments = schedule.filter((s: any) => 
            s && s.date && (s.status === "overdue" || (s.status === "pending" && s.date < todayStr))
          );

          if (overdueInstallments.length > 0) {
            const oldest = overdueInstallments.sort((a: any, b: any) => (a.date || "").localeCompare(b.date || ""))[0];
            if (oldest && oldest.date) {
              const oldestDate = new Date(oldest.date);
              const diffTime = Math.max(0, todayDate.getTime() - oldestDate.getTime());
              const days = Math.floor(diffTime / (1000 * 3600 * 24));
              
              overdue.push({
                clientName: l.clientName || "Cliente",
                daysOverdue: days,
                balance: l.balance || 0
              });
            }
          }
        } catch (e) {
          console.log("Error calculating overdue for loan", l.id, e);
        }
      });
      
      setOverdueClients(overdue.sort((a, b) => b.daysOverdue - a.daysOverdue));
      setTodayPayments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // 3. Today's payments list for report
    const unsubPaymentsList = onSnapshot(qPayments, (snap) => {
      setTodayPayments(snap.docs.map(d => d.data()));
    });

    return () => {
      unsubPayments();
      unsubLoans();
    };
  }, [profile?.ownerId]);

  const shareMasterReport = async () => {
    try {
      if (!viewShotRef.current) return;
      
      showAlert({
        title: "Generando Reporte",
        message: "Preparando reporte maestro HD...",
        type: "info"
      });

      const uri = await viewShotRef.current.capture();
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Reporte Maestro", UTI: "public.png" });
    } catch (error) {
      showAlert({ title: "Error", message: "No se pudo generar el reporte.", type: "error" });
    }
  };

  const shareDigitalTicket = async () => {
    try {
      if (!ticketRef.current) return;
      
      showAlert({
        title: "Generando Ticket",
        message: "Preparando tu recibo digital profesional...",
        type: "info"
      });

      const uri = await ticketRef.current.capture();
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Recibo Digital Cierre", UTI: "public.png" });
    } catch (error) {
      showAlert({ title: "Error", message: "No se pudo generar el ticket.", type: "error" });
    }
  };

  const shareReceipt = () => {
    const text = `📊 *RESUMEN CIERRE DE CAJA - PRESTAHD PRO*\n📅 Fecha: ${new Date().toLocaleDateString()}\n\n💰 Base Inicial: ${formatCurrency(base)}\n📈 Recojo Total: ${formatCurrency(finalCollected)}\n💸 Préstamos: ${formatCurrency(finalLoans)}\n📉 Gastos: ${formatCurrency(gasts)}\n\n---\n💵 *SALDO FINAL EFECTIVO: ${formatCurrency(totalBalance)}*\n📱 Total Yape: ${formatCurrency(finalYape)}\n🏦 Total Interbank: ${formatCurrency(finalInterbank)}\n💰 Total Efectivo: ${formatCurrency(finalCash)}\n\n_Generado automáticamente por PrestaHD Pro_`;
    
    Share.share({
      message: text,
    });
  };

  const formatCurrency = (val: number) => {
    const num = Number(val) || 0;
    const formatted = num.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, "$&,");
    return `S/ ${formatted}`;
  };

  const base = parseFloat(baseCash || "0");
  const gasts = parseFloat(expenses || "0");
  
  // Use manual values if provided, otherwise use automatic totals
  const finalYape = manualYape !== "" ? parseFloat(manualYape) : totalYape;
  const finalInterbank = manualInterbank !== "" ? parseFloat(manualInterbank) : totalInterbank;
  const finalCash = manualCash !== "" ? parseFloat(manualCash) : totalCash;
  const finalLoans = manualLoans !== "" ? parseFloat(manualLoans) : totalLoansIssued;
  
  // If manual total is provided, use it. Otherwise sum of individual methods.
  const finalCollected = manualCollected !== "" ? parseFloat(manualCollected) : (finalYape + finalInterbank + finalCash);
  
  const totalBalance = base + finalCash - finalLoans - gasts;
  const totalGeneral = base + finalCollected - finalLoans - gasts;

  const handleCloseDay = () => {
    showAlert({
      title: "Confirmar Cierre",
      message: "¿Deseas finalizar la jornada de hoy con este resumen?",
      type: "warning",
      buttons: [
        {
          text: "Cerrar Jornada",
          style: "destructive",
          onPress: () => {
            setIsClosing(true);
            setTimeout(() => {
              setIsClosing(false);
              showAlert({ title: "¡Éxito!", message: "Jornada cerrada correctamente.", type: "success" });
              navigation.navigate("Dashboard");
            }, 1500);
          },
        },
        { text: "Cancelar", style: "cancel" },
      ],
    });
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={colors.header} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()}>
          <Menu size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Resultado del Día</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TouchableOpacity onPress={shareDigitalTicket} style={styles.headerIconBtn}>
            <Smartphone size={22} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={shareMasterReport} style={styles.headerIconBtn}>
            <FileText size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Grid de métricas */}
        <Animated.View entering={FadeInDown} style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>BASE INICIAL</Text>
            <TextInput
              style={styles.summaryInput}
              keyboardType="numeric"
              placeholder="0.00"
              placeholderTextColor={colors.placeholder}
              value={baseCash}
              onChangeText={setBaseCash}
            />
          </View>

          <View style={[styles.summaryCard, styles.highlightCard, { borderColor: colors.primary }]}>
            <Text style={[styles.summaryLabel, { color: colors.primary }]}>RECOJO (EDITABLE)</Text>
            <TextInput
              style={[styles.summaryInput, { color: colors.primary }]}
              keyboardType="numeric"
              placeholder={totalCollected.toFixed(2)}
              placeholderTextColor={colors.placeholder}
              value={manualCollected}
              onChangeText={setManualCollected}
            />
          </View>

          <View style={[styles.summaryCard, styles.highlightCard, { borderColor: colors.danger }]}>
            <Text style={[styles.summaryLabel, { color: colors.danger }]}>PRÉSTAMOS (EDITABLE)</Text>
            <TextInput
              style={[styles.summaryInput, { color: colors.danger }]}
              keyboardType="numeric"
              placeholder={totalLoansIssued.toFixed(2)}
              placeholderTextColor={colors.placeholder}
              value={manualLoans}
              onChangeText={setManualLoans}
            />
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>GASTOS</Text>
            <TextInput
              style={[styles.summaryInput, { color: colors.warning }]}
              keyboardType="numeric"
              placeholder="0.00"
              placeholderTextColor={colors.placeholder}
              value={expenses}
              onChangeText={setExpenses}
            />
          </View>
        </Animated.View>

        {/* Resultado total */}
        <Animated.View entering={FadeInUp.delay(200)} style={styles.resultCard}>
          <Text style={styles.resultTitle}>RESUMEN DE CAJA</Text>
          <Text style={[styles.resultValue, { color: totalGeneral >= 0 ? colors.success : colors.danger }]}>
            {formatCurrency(totalGeneral)}
          </Text>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>💰 Base Inicial (Efectivo)</Text>
            <Text style={styles.detailValue}>{formatCurrency(base)}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>💵 Recojo Efectivo</Text>
            <TextInput
              style={[styles.detailValue, { color: colors.primary, minWidth: 80, textAlign: 'right' }]}
              keyboardType="numeric"
              placeholder={totalCash.toFixed(2)}
              value={manualCash}
              onChangeText={setManualCash}
            />
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>📱 Recojo Yape</Text>
            <TextInput
              style={[styles.detailValue, { color: '#742284', minWidth: 80, textAlign: 'right' }]}
              keyboardType="numeric"
              placeholder={totalYape.toFixed(2)}
              value={manualYape}
              onChangeText={setManualYape}
            />
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>🏦 Recojo Interbank</Text>
            <TextInput
              style={[styles.detailValue, { color: '#008E3B', minWidth: 80, textAlign: 'right' }]}
              keyboardType="numeric"
              placeholder={totalInterbank.toFixed(2)}
              value={manualInterbank}
              onChangeText={setManualInterbank}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>💸 Préstamos Entregados</Text>
            <Text style={[styles.detailValue, { color: colors.danger }]}>-{formatCurrency(finalLoans)}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>📉 Gastos Varios</Text>
            <Text style={[styles.detailValue, { color: colors.warning }]}>-{formatCurrency(gasts)}</Text>
          </View>

          <View style={[styles.detailRow, { marginTop: 10, borderTopWidth: 1, borderTopColor: colors.separator, paddingTop: 15 }]}>
            <Text style={[styles.detailLabel, { fontWeight: '900', color: colors.text }]}>SALDO FINAL EFECTIVO</Text>
            <Text style={[styles.detailValue, { fontSize: 20, color: totalBalance >= 0 ? colors.success : colors.danger }]}>
              {formatCurrency(totalBalance)}
            </Text>
          </View>
        </Animated.View>

        <TouchableOpacity
          style={[styles.closeButton, isClosing && { opacity: 0.7 }]}
          onPress={handleCloseDay}
          disabled={isClosing}
        >
          {isClosing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.closeButtonText}>FINALIZAR JORNADA</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Hidden ViewShots for Image Generation */}
      <View style={{ position: 'absolute', left: -5000 }}>
        <ViewShot ref={viewShotRef} options={{ format: "png", quality: 1.0 }}>
          <DailyReport 
            date={new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })}
            portfolioBalance={portfolioBalance}
            totalCollected={finalCollected}
            totalLent={finalLoans}
            expenses={gasts}
            finalCash={totalGeneral}
            payments={todayPayments}
            overdueClients={overdueClients}
            colors={colors}
          />
        </ViewShot>

        <ViewShot ref={ticketRef} options={{ format: "png", quality: 1.0 }}>
          <DailyReceipt
            date={new Date().toLocaleString('es-PE')}
            baseCash={base}
            totalCollected={finalCollected}
            totalCash={finalCash}
            totalYape={finalYape}
            totalInterbank={finalInterbank}
            totalLent={finalLoans}
            expenses={gasts}
            netBalance={totalGeneral}
            cashOnHand={totalBalance}
            colors={colors}
          />
        </ViewShot>
      </View>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 16,
    paddingBottom: 16,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary + "15",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.primary + "30",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.5,
  },
  scrollContent: { padding: 20, paddingBottom: 60 },

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  summaryCard: {
    width: "48%",
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 100,
    justifyContent: "space-between",
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  highlightCard: {
    borderWidth: 1.5,
  },
  summaryLabel: {
    color: colors.subtext,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  summaryValue: { fontSize: 18, fontWeight: "900" },
  summaryInput: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
    padding: 0,
    height: 34,
  },

  resultCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 24,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  resultTitle: {
    color: colors.subtext,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 8,
    textAlign: "center",
  },
  resultValue: {
    fontSize: 44,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 20,
    letterSpacing: -1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.separator,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  detailLabel: { color: colors.subtext, fontSize: 14, fontWeight: "600" },
  detailValue: { color: colors.text, fontSize: 16, fontWeight: "800" },

  closeButton: {
    backgroundColor: colors.success,
    height: 60,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  closeButtonText: { color: "#ffffff", fontSize: 16, fontWeight: "900", letterSpacing: 0.5 },
});

