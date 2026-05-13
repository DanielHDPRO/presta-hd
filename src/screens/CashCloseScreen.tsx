import React, { useEffect, useState, useMemo, useRef } from "react";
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
  Dimensions,
  Modal,
} from "react-native";
import {
  Wallet,
  Menu,
  ChevronRight,
  ChevronLeft,
  Smartphone,
  Banknote,
  Share2,
  Trash2,
  Plus,
  Filter,
  CreditCard,
  X,
} from "lucide-react-native";
import ViewShot from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useAlert } from "../contexts/AlertContext";
import { db, auth } from "../firebase";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { LoanService } from "../services/LoanService";
import { localDb } from "../services/localDb";
import { LinearGradient } from "expo-linear-gradient";
import { format, startOfMonth, endOfMonth, startOfWeek, addMonths, subMonths } from "date-fns";
import { es } from "date-fns/locale";
import { ScreenHeader } from "../components/ScreenHeader";

const { width } = Dimensions.get("window");

export const CashCloseScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = useMemo(() => getStyles(colors, theme), [colors, theme]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"day" | "week" | "month">("day");
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  const [baseCash, setBaseCash] = useState("0");
  const [otherIncomes, setOtherIncomes] = useState("0");
  const [detailedExpenses, setDetailedExpenses] = useState<{id: string, desc: string, amount: number}[]>([]);
  const [newExpenseDesc, setNewExpenseDesc] = useState("");
  const [newExpenseAmount, setNewExpenseAmount] = useState("");
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  const [payments, setPayments] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [portfolioBalance, setPortfolioBalance] = useState(0);
  const [portfolioRemaining, setPortfolioRemaining] = useState(0);
  const [expectedToday, setExpectedToday] = useState(0);
  
  const [filterMethod, setFilterMethod] = useState("TODOS");
  const ticketRef = useRef<any>(null);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    
    setLoading(true);

    const safeDate = selectedDate instanceof Date && !isNaN(selectedDate.getTime()) ? selectedDate : new Date();
    const todayStr = format(safeDate, "yyyy-MM-dd");
    let startDateStr = todayStr;
    let endDateStr = todayStr;

    if (viewMode === "week") {
      startDateStr = format(startOfWeek(safeDate, { weekStartsOn: 1 }), "yyyy-MM-dd");
      endDateStr = todayStr;
    } else if (viewMode === "month") {
      startDateStr = format(startOfMonth(safeDate), "yyyy-MM-dd");
      endDateStr = format(endOfMonth(safeDate), "yyyy-MM-dd");
    }

    const unsubPayments = db.collection("payments")
      .where("ownerId", "==", targetUid)
      .where("date", ">=", startDateStr)
      .where("date", "<=", endDateStr)
      .onSnapshot((snap: any) => {
        try {
          if (!snap) return;
          const pData = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
          setPayments(pData || []);
        } catch (e) {
          console.error("Payments sync error", e);
        }
      }, (err: any) => console.log("Payments Error", err));

    const unsubLoans = db.collection("loans")
      .where("ownerId", "==", targetUid)
      .onSnapshot((snap: any) => {
        try {
          if (!snap) return;
          const allLoans = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
          const deduped = LoanService.getDeduplicatedLoans(allLoans || []);
          
          const filtered = deduped.filter((l: any) => {
            const lStart = (l.startDate || "").split("T")[0];
            return lStart >= startDateStr && lStart <= endDateStr;
          });
          setLoans(filtered);

          const activeLoans = deduped.filter((l: any) => l.status !== "paid" && l.status !== "cancelled");
          const activeStats = activeLoans.map(l => LoanService.calculateLoanStats(l));
          
          const totalToCollect = activeLoans.reduce((sum, l) => sum + (Number(l.totalAmount) || 0), 0);
          const totalRemaining = activeStats.reduce((acc, s) => acc + (Number(s.remainingBalance) || 0), 0);
          
          // Expected Today
          const expected = activeLoans.reduce((sum, loan) => {
            const todayItem = (loan.schedule || []).find((s: any) => s.date === todayStr && s.status !== "paid");
            return sum + (Number(todayItem?.amount) || 0);
          }, 0);

          setPortfolioBalance(totalToCollect || 1);
          setPortfolioRemaining(totalRemaining || 0);
          setExpectedToday(expected);
        } catch (e) {
          console.error("Loans sync error", e);
        } finally {
          setLoading(false);
        }
      }, (err: any) => {
        console.log("Loans Error", err);
        setLoading(false);
      });

    return () => {
      unsubPayments();
      unsubLoans();
    };
  }, [profile?.ownerId, viewMode, selectedDate]);

  useEffect(() => {
    const loadMetrics = async () => {
      try {
        const dateKey = selectedDate instanceof Date ? selectedDate.toISOString().split("T")[0] : format(new Date(), "yyyy-MM-dd");
        const key = `metrics_${dateKey}`;
        const saved = await localDb.get(key);
        if (saved) {
          setBaseCash(saved.baseCash || "0");
          setOtherIncomes(saved.otherIncomes || "0");
          setDetailedExpenses(saved.detailedExpenses || []);
        } else {
          setBaseCash("0"); setOtherIncomes("0"); setDetailedExpenses([]);
        }
      } catch (e) {}
    };
    loadMetrics();
  }, [selectedDate, viewMode]);

  const saveMetrics = async (base: string, incomes: string, expenses: any[]) => {
    try {
      const dateKey = selectedDate.toISOString().split("T")[0];
      const key = `metrics_${dateKey}`;
      await localDb.save(key, { baseCash: base, otherIncomes: incomes, detailedExpenses: expenses });
    } catch (e) {}
  };

  const handleAddExpense = () => {
    if (!newExpenseDesc || !newExpenseAmount) return;
    const newExp = {
      id: Date.now().toString(),
      desc: newExpenseDesc,
      amount: parseFloat(newExpenseAmount) || 0
    };
    const updated = [...detailedExpenses, newExp];
    setDetailedExpenses(updated);
    setNewExpenseDesc(""); setNewExpenseAmount(""); setShowExpenseModal(false);
    saveMetrics(baseCash, otherIncomes, updated);
  };

  const totals = useMemo(() => {
    let cash = 0, yape = 0, interbank = 0, other = 0, profit = 0;
    payments.forEach(p => {
      const amt = Number(p.amount) || 0;
      const m = (p.paymentMethod || p.method || "efectivo").toLowerCase();
      if (m === "yape" || m === "plin") yape += amt;
      else if (m === "banco" || m === "interbank") interbank += amt;
      else if (m === "efectivo") cash += amt;
      else other += amt;
      profit += p.interestAmount ? Number(p.interestAmount) : (amt * 0.2);
    });
    const totalCollected = cash + yape + interbank + other;
    const totalLoans = loans.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
    const totalExpenses = detailedExpenses.reduce((sum, e) => sum + e.amount, 0);
    const base = parseFloat(baseCash) || 0;
    const incomes = parseFloat(otherIncomes) || 0;
    return {
      cash, yape, interbank, other, totalCollected, totalLoans, totalExpenses, base, incomes, profit,
      cashOnHand: base + cash - totalLoans - totalExpenses + incomes,
      totalBalance: base + totalCollected - totalLoans - totalExpenses + incomes
    };
  }, [payments, loans, detailedExpenses, baseCash, otherIncomes]);

  const filteredPayments = useMemo(() => {
    if (filterMethod === "TODOS") return payments;
    return payments.filter(p => {
      const m = (p.paymentMethod || p.method || "efectivo").toLowerCase();
      if (filterMethod === "YAPE") return m === "yape" || m === "plin";
      if (filterMethod === "BANCO") return m === "banco" || m === "interbank";
      if (filterMethod === "EFECTIVO") return m === "efectivo";
      return false;
    });
  }, [payments, filterMethod]);

  const formatCurrency = (val: any) => {
    const num = Number(val) || 0;
    return `S/ ${num.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const shareReport = async () => {
    try {
      if (!ticketRef.current) return;
      const uri = await ticketRef.current.capture();
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Cierre de Caja", UTI: "public.png" });
    } catch (e) {
      showAlert({ title: "Error", message: "No se pudo generar el reporte.", type: "error" });
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
      
      <ScreenHeader 
        title="Cierre de Caja" 
        navigation={navigation}
        rightElement={
          <TouchableOpacity onPress={shareReport}>
            <Share2 size={22} color={colors.text} />
          </TouchableOpacity>
        }
      />

      <View style={styles.tabContainer}>
        {["day", "week", "month"].map(m => (
          <TouchableOpacity key={m} style={[styles.tab, viewMode === m && styles.activeTab]} onPress={() => setViewMode(m as any)}>
            <Text style={[styles.tabText, viewMode === m && styles.activeTabText]}>{m.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.periodNav}>
          <TouchableOpacity onPress={() => setSelectedDate(prev => subMonths(prev, viewMode === "month" ? 1 : 0))} disabled={viewMode !== "month"}>
            <ChevronLeft size={24} color={viewMode === "month" ? colors.text : colors.border} />
          </TouchableOpacity>
          <Text style={styles.periodText}>{viewMode === "month" ? format(selectedDate, "MMMM yyyy", { locale: es }).toUpperCase() : "PERÍODO ACTUAL"}</Text>
          <TouchableOpacity onPress={() => setSelectedDate(prev => addMonths(prev, viewMode === "month" ? 1 : 0))} disabled={viewMode !== "month"}>
            <ChevronRight size={24} color={viewMode === "month" ? colors.text : colors.border} />
          </TouchableOpacity>
        </View>

        <Animated.View entering={FadeInDown} style={styles.heroCardContainer}>
          <LinearGradient colors={[colors.primary, "#4f46e5"]} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.heroCard}>
            <View style={styles.heroMainRow}>
              <View><Text style={styles.heroLabel}>RECAUDADO DEL PERÍODO</Text><Text style={styles.heroValue}>{formatCurrency(totals.totalCollected)}</Text></View>
              <View style={styles.profitBadgeLarge}><Text style={styles.profitLabel}>GANANCIA</Text><Text style={styles.profitValue}>+{formatCurrency(totals.profit)}</Text></View>
            </View>
            <View style={styles.realTimeGrid}>
              {[
                { l: "SALDO TOTAL REAL", v: totals.totalBalance, c: '#4ade80' },
                { l: "COBRO ESPERADO", v: expectedToday, c: '#60a5fa' },
                { l: "RECAUDADO", v: totals.totalCollected, c: '#facc15' },
                { l: "CARTERA ACTUAL", v: portfolioRemaining },
                { l: "EFECTIVO CAJA", v: totals.cashOnHand, c: '#facc15' },
                { l: "GASTOS", v: totals.totalExpenses, c: '#ff8a8a' },
              ].map((it, i) => (
                <View key={i} style={[styles.rtItem, it.l === "SALDO TOTAL REAL" ? { minWidth: '100%' } : {}]}>
                  <Text style={styles.rtLabel}>{it.l}</Text>
                  <Text style={[styles.rtValue, it.c ? { color: it.c } : {}]}>{formatCurrency(it.v)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.progressContainer}>
              <View style={styles.progressLabels}>
                <Text style={styles.progressText}>PROGRESO DE COBRO</Text>
                <Text style={styles.progressText}>{Math.round((portfolioBalance - portfolioRemaining) / portfolioBalance * 100 || 0)}%</Text>
              </View>
              <View style={styles.progressBarBg}><View style={[styles.progressBarFill, { width: `${Math.min(100, (portfolioBalance - portfolioRemaining) / portfolioBalance * 100) || 0}%` }]} /></View>
            </View>
          </LinearGradient>
        </Animated.View>

        <View style={styles.metricsGrid}>
          {[
            { t: "Base Inicial", v: baseCash, s: setBaseCash, i: Banknote, c: colors.primary },
            { t: "Otros Ingresos", v: otherIncomes, s: setOtherIncomes, i: Plus, c: "#4ade80" }
          ].map((m, i) => (
            <View key={i} style={styles.metricCard}>
              <View style={[styles.metricIconBox, { backgroundColor: m.c + '15' }]}><m.i size={18} color={m.c} /></View>
              <Text style={styles.metricTitle}>{m.t}</Text>
              <TextInput style={styles.metricInput} keyboardType="numeric" value={m.v} onChangeText={t => { m.s(t); saveMetrics(i===0?t:baseCash, i===1?t:otherIncomes, detailedExpenses); }} />
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Gastos Detallados</Text><TouchableOpacity onPress={() => setShowExpenseModal(true)} style={styles.addBtn}><Plus size={16} color="white" /><Text style={styles.addBtnText}>AGREGAR</Text></TouchableOpacity></View>
          <View style={styles.card}>
            {detailedExpenses.length === 0 ? <Text style={styles.emptyText}>No hay gastos registrados</Text> : detailedExpenses.map(exp => (
              <View key={exp.id} style={styles.expenseItem}>
                <Text style={[styles.expenseDesc, { flex: 1 }]}>{exp.desc}</Text>
                <Text style={styles.expenseAmount}>-{formatCurrency(exp.amount)}</Text>
                <TouchableOpacity onPress={() => { const u = detailedExpenses.filter(e => e.id !== exp.id); setDetailedExpenses(u); saveMetrics(baseCash, otherIncomes, u); }} style={styles.deleteBtn}><Trash2 size={16} color={colors.danger} /></TouchableOpacity>
              </View>
            ))}
            <View style={styles.cardDivider} /><View style={styles.expenseTotalRow}><Text style={styles.expenseTotalLabel}>Total Gastos</Text><Text style={styles.expenseTotalValue}>-{formatCurrency(totals.totalExpenses)}</Text></View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Historial de Cobros</Text>
          <View style={[styles.card, { marginTop: 12 }]}>
            {filteredPayments.length === 0 ? <Text style={styles.emptyText}>No hay transacciones</Text> : filteredPayments.map(p => (
              <View key={p.id} style={styles.transRow}>
                <View style={styles.transAvatar}><Text style={styles.transInitial}>{p.clientName?.[0] || "?"}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.transName}>{p.clientName || "Cliente"}</Text>
                  <Text style={styles.transSub}>
                    {(() => {
                      try {
                        const d = p.createdAt ? (p.createdAt.toDate ? p.createdAt.toDate() : new Date(p.createdAt)) : new Date();
                        return isNaN(d.getTime()) ? "--:--" : format(d, "HH:mm");
                      } catch (e) { return "--:--"; }
                    })()} • {(p.method || "efectivo").toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.transValue}>+{formatCurrency(p.amount)}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.footerResult}>
          <View style={styles.footerRow}><Text style={styles.footerLabel}>EFECTIVO EN MANO</Text><Text style={[styles.footerValue, { color: totals.cashOnHand >= 0 ? colors.primary : colors.danger }]}>{formatCurrency(totals.cashOnHand)}</Text></View>
        </View>

        <TouchableOpacity style={styles.mainActionBtn} onPress={() => { showAlert({ title: "Cerrar Jornada", message: "¿Finalizar cierre?", type: "warning", onConfirm: () => { setIsClosing(true); setTimeout(() => { setIsClosing(false); navigation.goBack(); }, 1000); } }); }} disabled={isClosing}>
          {isClosing ? <ActivityIndicator color="white" /> : <Text style={styles.mainActionText}>CERRAR JORNADA</Text>}
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={showExpenseModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Animated.View entering={ZoomIn} style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Nuevo Gasto</Text><TouchableOpacity onPress={() => setShowExpenseModal(false)}><X size={24} color={colors.text} /></TouchableOpacity></View>
            <TextInput style={styles.modalInput} placeholder="Descripción" value={newExpenseDesc} onChangeText={setNewExpenseDesc} />
            <TextInput style={[styles.modalInput, { marginTop: 12 }]} placeholder="Monto" keyboardType="numeric" value={newExpenseAmount} onChangeText={setNewExpenseAmount} />
            <TouchableOpacity style={styles.modalActionBtn} onPress={handleAddExpense}><Text style={styles.modalActionText}>GUARDAR</Text></TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>

      <View style={{ position: 'absolute', left: -5000 }}>
        <ViewShot ref={ticketRef} options={{ format: "png", quality: 0.9 }}>
           <View style={{ width: 400, padding: 30, backgroundColor: 'white' }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', textAlign: 'center' }}>RESUMEN PRESTAHD</Text>
              <Text style={{ textAlign: 'center', marginBottom: 20 }}>{format(selectedDate, "PPP", { locale: es })}</Text>
              <Text>Total Cobros: {formatCurrency(totals.totalCollected)}</Text>
              <Text>Total Préstamos: {formatCurrency(totals.totalLoans)}</Text>
              <Text>Total Gastos: {formatCurrency(totals.totalExpenses)}</Text>
              <View style={{ height: 1, backgroundColor: '#eee', marginVertical: 10 }} />
              <Text style={{ fontWeight: 'bold' }}>EFECTIVO FINAL: {formatCurrency(totals.cashOnHand)}</Text>
           </View>
        </ViewShot>
      </View>
    </SafeAreaView>
  );
};

const getStyles = (colors: any, theme: string) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background },
  header: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    paddingHorizontal: 20, 
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 15 : 15,
    paddingBottom: 15,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  headerTitle: { fontSize: 18, fontWeight: "900", color: colors.text },
  headerSubtitle: { fontSize: 11, color: colors.subtext, textTransform: 'capitalize' },
  shareBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary + '15', justifyContent: "center", alignItems: "center" },
  tabContainer: { flexDirection: 'row', padding: 12, backgroundColor: colors.card, gap: 8 },
  tab: { flex: 1, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.cardElevated },
  activeTab: { backgroundColor: colors.primary },
  tabText: { fontSize: 10, fontWeight: '900', color: colors.subtext },
  activeTabText: { color: 'white' },
  scrollContent: { padding: 16, paddingBottom: 100 },
  periodNav: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20, marginBottom: 20 },
  periodText: { fontSize: 13, fontWeight: '900', color: colors.text },
  heroCardContainer: { marginBottom: 20, borderRadius: 24, overflow: 'hidden' },
  heroCard: { padding: 20 },
  heroMainRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  heroLabel: { fontSize: 9, fontWeight: '900', color: 'rgba(255,255,255,0.7)' },
  heroValue: { fontSize: 28, fontWeight: '900', color: 'white' },
  profitBadgeLarge: { backgroundColor: 'rgba(255,255,255,0.2)', padding: 10, borderRadius: 12, alignItems: 'flex-end' },
  profitLabel: { fontSize: 8, fontWeight: '900', color: 'rgba(255,255,255,0.7)' },
  profitValue: { fontSize: 14, fontWeight: '900', color: '#4ade80' },
  realTimeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 15 },
  rtItem: { flex: 1, minWidth: '45%', backgroundColor: 'rgba(0,0,0,0.1)', padding: 10, borderRadius: 12 },
  rtLabel: { fontSize: 8, fontWeight: '800', color: 'rgba(255,255,255,0.6)', marginBottom: 2 },
  rtValue: { fontSize: 13, fontWeight: '900', color: 'white' },
  progressContainer: { marginTop: 10 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  progressText: { fontSize: 8, color: 'rgba(255,255,255,0.7)', fontWeight: '700' },
  progressBarBg: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2 },
  progressBarFill: { height: '100%', backgroundColor: 'white', borderRadius: 2 },
  metricsGrid: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  metricCard: { flex: 1, backgroundColor: colors.card, padding: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  metricIconBox: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  metricTitle: { fontSize: 10, fontWeight: '800', color: colors.subtext, marginBottom: 4 },
  metricInput: { fontSize: 18, fontWeight: '900', color: colors.text, padding: 0 },
  section: { marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: colors.text },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  addBtnText: { fontSize: 9, fontWeight: '900', color: 'white' },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.border },
  cardDivider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  emptyText: { color: colors.subtext, textAlign: 'center', fontSize: 12, padding: 5 },
  expenseItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  expenseDesc: { fontSize: 13, fontWeight: '700', color: colors.text },
  expenseAmount: { fontSize: 13, fontWeight: '800', color: colors.danger },
  deleteBtn: { padding: 4, marginLeft: 8 },
  expenseTotalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  expenseTotalLabel: { fontSize: 11, fontWeight: '800', color: colors.subtext },
  expenseTotalValue: { fontSize: 16, fontWeight: '900', color: colors.danger },
  transRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  transAvatar: { width: 32, height: 32, borderRadius: 8, backgroundColor: colors.cardElevated, justifyContent: 'center', alignItems: 'center' },
  transInitial: { fontSize: 14, fontWeight: '900', color: colors.primary },
  transName: { fontSize: 13, fontWeight: '800', color: colors.text },
  transSub: { fontSize: 9, color: colors.subtext, marginTop: 2 },
  transValue: { fontSize: 14, fontWeight: '900', color: colors.primary },
  footerResult: { padding: 20, backgroundColor: colors.primary + '08', borderRadius: 24, borderWidth: 1, borderColor: colors.primary + '20', marginBottom: 20 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerLabel: { fontSize: 12, fontWeight: '900', color: colors.primary },
  footerValue: { fontSize: 22, fontWeight: '900' },
  mainActionBtn: { height: 55, borderRadius: 18, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  mainActionText: { color: 'white', fontSize: 15, fontWeight: '900' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: width * 0.85, backgroundColor: colors.card, borderRadius: 24, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: colors.text },
  modalInput: { backgroundColor: colors.cardElevated, borderRadius: 10, padding: 10, color: colors.text, fontSize: 15 },
  modalActionBtn: { backgroundColor: colors.primary, padding: 12, borderRadius: 12, alignItems: 'center', marginTop: 20 },
  modalActionText: { color: 'white', fontWeight: '900' },
  menuBtn: { padding: 4 }
});
