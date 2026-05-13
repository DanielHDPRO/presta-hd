import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Modal,
  ScrollView,
  Platform,
  StatusBar,
  ActivityIndicator,
  Image,
  Linking,
} from "react-native";
import {
  ArrowRight,
  FileText,
  MoreVertical,
  Calendar,
  Clock,
  Search,
  Menu,
  MessageCircle,
  CheckCircle,
  Users,
  X,
  AlertTriangle,
} from "lucide-react-native";

import { 
  collection, 
  query, 
  where, 
  onSnapshot,
  doc,
  updateDoc,
  setDoc,
  deleteDoc,
} from "@react-native-firebase/firestore";
import { db, auth } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { formatShortDate, getTodayStr } from "../utils/dateUtils";
import { useAlert } from "../contexts/AlertContext";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";

import { PremiumLabel } from "../components/PremiumLabel";
import { LoanService } from "../services/LoanService";
import { ScreenHeader } from "../components/ScreenHeader";
import { localDb } from "../services/localDb";


export const PaymentsScreen = ({ navigation, route }: any) => {
  const { theme, colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  
  const [loans, setLoans] = useState([]);
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("yape");
  const [localization, setLocalization] = useState({ currency: "S/.", code: "+51" });
  const [filterType, setFilterType] = useState<"HOY" | "TODOS">("HOY");

  const [previewBalance, setPreviewBalance] = useState("");
  const [previewDate, setPreviewDate] = useState(getTodayStr());

  useEffect(() => {
    if (!auth.currentUser) return;
    const targetUid = (profile ? profile.ownerId : undefined) || uid;

    // LOCAL LOAD (Nativo Local)
    const loadLocal = async () => {
      const cachedLoans = await localDb.getAll("loans_cache_" + targetUid);
      const cachedClients = await localDb.getAll("clients_cache_" + targetUid);
      if (cachedLoans.length > 0) setLoans(cachedLoans as any);
      if (cachedClients.length > 0) setClients(cachedClients as any);
      if (cachedLoans.length > 0) setLoading(false);
    };
    loadLocal();

    const qClients = query(collection(db, "clients"), where("ownerId", "==", targetUid));
    const unsubClients = onSnapshot(qClients, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setClients(data as any);
      localDb.saveFullCollection("clients_cache_" + targetUid, data);
    });

    const qLoans = query(collection(db, "loans"), where("ownerId", "==", targetUid));
    const unsubLoans = onSnapshot(qLoans, (snap) => {
      try {
        const allLoans = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        const active = allLoans.filter(l => l.status !== "paid" && l.status !== "cancelled");
        setLoans(active as any);
        setLoading(false);
        localDb.saveFullCollection("loans_cache_" + targetUid, allLoans);
      } catch (e) {
        setLoading(false);
      }
    }, (err) => {
      setLoading(false);
    });

    return () => {
      unsubClients();
      unsubLoans();
    };
  }, [(profile ? profile.ownerId : undefined)]);

  const filteredLoans = useMemo(() => {
    const todayStr = getTodayStr();
    const todayDate = new Date(todayStr + "T12:00:00");
    const msPerDay = 1000 * 60 * 60 * 24;

    /**
     * 3-layer check to determine if a loan requires collection today:
     * 
     * Layer 1 – SCHEDULE: Any unpaid installment with date ≤ today (catches overdue & today)
     * Layer 2 – FREQUENCY CYCLE: Loan is current but today IS the payment cycle day
     *   - diario:    every day the loan is active
     *   - semanal:   same weekday as the first scheduled payment (e.g. always Monday)
     *   - quincenal: every 15 days counting from the start date
     *   - mensual:   same day of month as the first scheduled payment
     * Layer 3 – FALLBACK: No schedule stored at all → show loan (legacy data)
     */
    const isDueToday = (loan: any): boolean => {
      const schedule = loan.schedule;

      // ── LAYER 3: No schedule ─────────────────────────────────────────────────
      if (!schedule || !Array.isArray(schedule) || schedule.length === 0) return true;

      // ── LAYER 1: Any unpaid past-or-today installment ───────────────────────
      const hasUnpaidDue = schedule.some((inst: any) =>
        inst.date <= todayStr &&
        (inst.status === "pending" || inst.status === "partial" || inst.status === "overdue")
      );
      if (hasUnpaidDue) return true;

      // ── LAYER 2: Frequency-cycle check (all past installments already paid) ─
      // This catches the case where a client is up-to-date but today IS their collection day.
      const freq = loan.frequency || "diario";

      if (freq === "diario") {
        // Daily: show every day the loan is active
        if (loan.startDate) {
          const startDate = new Date(loan.startDate + "T12:00:00");
          const daysDiff = Math.round((todayDate.getTime() - startDate.getTime()) / msPerDay);
          return daysDiff >= 1;
        }
        return true;
      }

      if (freq === "semanal") {
        // Weekly: show if today's weekday matches the weekday of the first scheduled payment
        const firstPaymentWeekday = new Date(schedule[0].date + "T12:00:00").getDay();
        return todayDate.getDay() === firstPaymentWeekday;
      }

      if (freq === "quincenal") {
        // Biweekly: show if today is exactly N×15 days after the loan start
        if (loan.startDate) {
          const startDate = new Date(loan.startDate + "T12:00:00");
          const daysDiff = Math.round((todayDate.getTime() - startDate.getTime()) / msPerDay);
          return daysDiff >= 15 && daysDiff % 15 === 0;
        }
        return false;
      }

      if (freq === "mensual") {
        // Monthly: show if today's day-of-month matches the first scheduled payment
        const firstPaymentDay = new Date(schedule[0].date + "T12:00:00").getDate();
        return todayDate.getDate() === firstPaymentDay;
      }

      return false;
    };

    return loans
      .filter(loan => {
        if (filterType === "TODOS") return true;
        return isDueToday(loan);
      })
      .map(loan => {
        let instAmt = Number(loan.installmentAmount);
        if (isNaN(instAmt) || instAmt <= 0) {
          const total = Number(loan.totalAmount) || (Number(loan.amount) * 1.2) || 0;
          const count = Number(loan.installments) || 24;
          instAmt = total / (count > 0 ? count : 24);
        }

        const client = clients.find(c => 
          (c.id && loan.clientId && String(c.id).trim() === String(loan.clientId).trim()) ||
          (c.name && loan.clientName && String(c.name).trim().toLowerCase() === String(loan.clientName).trim().toLowerCase())
        );
        const phoneNumber = loan.clientPhone || (client ? client.phone : undefined);

        const overdueItems = (loan.schedule || []).filter((s: any) => 
          s.date < todayStr && (s.status === "pending" || s.status === "partial" || s.status === "overdue")
        );
        const installmentsBehind = overdueItems.length;
        const overdueDatesStr = installmentsBehind > 0 
          ? overdueItems.map((i:any) => formatShortDate(i.date)).join(", ") 
          : "";

        return {
          ...loan,
          clientName: loan.clientName || (client ? client.name : undefined) || "Cliente Desconocido",
          photoURL: client?.photoURL,
          installmentAmount: instAmt,
          phone: phoneNumber,
          installmentsBehind,
          overdueDates: overdueDatesStr
        };
      })
      .filter(l => l.clientName.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => a.clientName.localeCompare(b.clientName));
  }, [loans, clients, search, filterType]);

  const handleWhatsApp = (item: any) => {
    // Try to get phone from multiple sources
    const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
    const client = clients.find(c => String(c.id).trim() === String(item.clientId).trim());
    const rawPhone = item.clientPhone || item.phone || (client ? client.phone : undefined);
    
    if (!rawPhone || rawPhone.trim() === "") {
      showAlert({ title: "Sin número", message: "Este cliente no tiene un teléfono registrado en el sistema.", type: "info" });
      return;
    }
    
    const cleanPhone = normalizePhoneForWhatsApp(rawPhone);
    const msg = `Hola ${item.clientName}, te escribo respecto a tu cuota de hoy.`;
    
    Linking.openURL(`whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`).catch(() => {
      Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`);
    });
  };

  const handleViewReceipt = (item: any) => {
    const paidItems = (item.schedule || []).filter((s: any) => s.status === "paid" || s.status === "partial");
    const lastPaid = paidItems.length > 0 ? paidItems[paidItems.length - 1] : null;

    navigation.navigate("Receipt", { 
      loan: { ...item, id: item.id }, 
      paymentInfo: lastPaid ? {
        amount: lastPaid.paidAmount || lastPaid.amount,
        method: lastPaid.paymentMethod || "efectivo",
        date: lastPaid.paidAt?.split('T')[0] || lastPaid.date,
        installmentNum: lastPaid.day || paidItems.length
      } : undefined,
      type: "payment_summary" 
    });
  };


  const handlePaymentAmountChange = (text: string) => {
    setPaymentAmount(text);
    const amount = parseFloat(text);
    if (!isNaN(amount) && selectedLoan) {
      const currentBalance = Number(selectedLoan.balance) || 0;
      setPreviewBalance(Math.max(0, currentBalance - amount).toFixed(2));
    } else {
      setPreviewBalance(Number((selectedLoan ? selectedLoan.balance : undefined) || 0).toFixed(2));
    }
  };

  const handleFinalPayment = async () => {
    if (!selectedLoan || !paymentAmount) return;
    const amount = parseFloat(paymentAmount);
    
    if (isNaN(amount) || amount <= 0) return showAlert({ title: "Error", message: "Monto de abono inválido", type: "error" });
    
    setIsSaving(true);
    try {
      const loanRef = doc(db, "loans", selectedLoan.id);
      const paymentId = Math.random().toString(36).substring(7);
      const paymentData = {
        id: paymentId,
        loanId: selectedLoan.id,
        clientId: selectedLoan.clientId,
        clientName: selectedLoan.clientName,
        amount: amount,
        date: previewDate,
        method: paymentMethod,
        createdAt: new Date().toISOString(),
        ownerId: (profile ? profile.ownerId : undefined) || auth.currentUser?.uid,
      };

      const paymentRef = doc(db, "payments", paymentId);
      await setDoc(paymentRef, paymentData);
      
      const newSchedule = LoanService.applyPayment(selectedLoan, amount);
      const stats = LoanService.calculateLoanStats({ ...selectedLoan, schedule: newSchedule });

      // Find which installment was paid (the one that changed to 'paid' or 'partial')
      const paidItem = newSchedule.find((item, idx) => {
        const oldItem = selectedLoan.schedule?.[idx];
        return item.status !== oldItem?.status && (item.status === "paid" || item.status === "partial");
      });

      const updatedPaymentData = {
        ...paymentData,
        installmentNum: paidItem ? paidItem.day : (stats.paidCount)
      };

      await updateDoc(loanRef, { 
        schedule: newSchedule,
        balance: stats.remainingBalance,
        status: stats.isPaid ? "paid" : "active"
      });

      setSelectedLoan(null);
      setPaymentAmount("");
      
      navigation.navigate("Receipt", {
        loan: { ...selectedLoan, remainingBalance: stats.remainingBalance, schedule: newSchedule },
        paymentInfo: updatedPaymentData,
        type: "payment"
      });

    } catch (e: any) {
      showAlert({ title: "Error", message: e.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const renderLoanItem = ({ item, index }: any) => {
    const isOverdue = item.isOverdue || false;
    return (
      <Animated.View entering={FadeInDown.delay(index * 50)} layout={LinearTransition}>
        <TouchableOpacity style={styles.loanCard} onPress={() => {
          setSelectedLoan(item);
          let instAmt = Number(item.installmentAmount);
          setPaymentAmount(instAmt.toFixed(2));
          setPreviewBalance((Number(item.balance) - instAmt).toFixed(2));
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.clientAvatar, { overflow: 'hidden' }]}>
              {item.photoURL ? (
                <Image source={{ uri: item.photoURL }} style={{ width: '100%', height: '100%' }} />
              ) : (
                <Text style={styles.avatarText}>{item.clientName?.charAt(0)}</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.clientName} numberOfLines={1}>{item.clientName}</Text>
              <View style={styles.premiumLabelRow}>
                <PremiumLabel text={item.frequency?.toUpperCase() || "DIARIO"} icon={Clock} />
                {item.installmentsBehind > 0 && (
                  <View style={{ backgroundColor: '#ef444420', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#ef444450', marginLeft: 6 }}>
                    <Text style={{ color: '#ef4444', fontSize: 9, fontWeight: '800' }}>{item.installmentsBehind} ATRASOS</Text>
                  </View>
                )}
              </View>
            </View>
            <View style={styles.solidBalanceBox}>
              <Text style={styles.solidBalanceLabel}>PRÉSTAMO</Text>
              <Text style={styles.solidBalanceValue}>{localization.currency} {(Number(item.totalAmount) || 0).toFixed(2)}</Text>
              <Text style={[styles.solidBalanceLabel, { color: colors.primary, marginTop: 2 }]}>SALDO: {(Number(item.balance) || 0).toFixed(2)}</Text>
            </View>
          </View>
          <View style={styles.cardActions}>
            <TouchableOpacity 
              style={[styles.mainActionBtn, { backgroundColor: colors.primary + "15", borderColor: colors.primary }]}
              onPress={() => setSelectedLoan(item)}
            >
              <Text style={[styles.mainActionText, { color: colors.primary }]}>REGISTRAR PAGO</Text>
            </TouchableOpacity>
            <View style={styles.iconActions}>
              <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate("LoanCalendar", { loanId: item.id })}>
                <Calendar size={16} color={colors.text} />
              </TouchableOpacity>
              {item.installmentsBehind > 0 && (
                <TouchableOpacity 
                  style={[styles.iconBtn, { borderColor: '#ef444440', backgroundColor: '#ef444410' }]} 
                  onPress={() => navigation.navigate("Receipt", { loan: { ...item, remainingBalance: item.balance }, type: "fine" })}
                >
                  <AlertTriangle size={16} color="#ef4444" />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.iconBtn} onPress={() => handleWhatsApp(item)}>
                <MessageCircle size={16} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn} onPress={() => handleViewReceipt(item)}>
                <FileText size={16} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
      <ScreenHeader title="Cobros del Día" navigation={navigation} />
      <View style={styles.searchBar}>
        <Search size={20} color={colors.subtext} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar cliente..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor={colors.placeholder}
        />
      </View>

      <View style={styles.filterRow}>
        <TouchableOpacity 
          style={[styles.filterTab, filterType === "HOY" && styles.filterTabActive]} 
          onPress={() => setFilterType("HOY")}
        >
          <Clock size={16} color={filterType === "HOY" ? "white" : colors.subtext} />
          <Text style={[styles.filterTabText, filterType === "HOY" && styles.filterTabTextActive]}>PARA HOY</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.filterTab, filterType === "TODOS" && styles.filterTabActive]} 
          onPress={() => setFilterType("TODOS")}
        >
          <Users size={16} color={filterType === "TODOS" ? "white" : colors.subtext} />
          <Text style={[styles.filterTabText, filterType === "TODOS" && styles.filterTabTextActive]}>TODOS</Text>
        </TouchableOpacity>
      </View>
      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 50 }} />
      ) : (
        <FlatList
          data={filteredLoans}
          keyExtractor={item => item.id}
          renderItem={renderLoanItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={() => (
            <View style={styles.empty}>
              <View style={styles.emptyIconContainer}>
                {filterType === "HOY" ? (
                  <CheckCircle size={64} color={colors.primary + "40"} />
                ) : (
                  <Search size={64} color={colors.border} />
                )}
              </View>
              <Text style={styles.emptyText}>
                {filterType === "HOY" 
                  ? "¡Todo al día!\nNo hay cobros para hoy." 
                  : "No se encontraron préstamos"}
              </Text>
              {filterType === "HOY" && (
                <TouchableOpacity 
                  style={styles.emptySubBtn}
                  onPress={() => setFilterType("TODOS")}
                >
                  <Text style={styles.emptySubBtnText}>Ver todos los préstamos</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}
      <Modal visible={!!selectedLoan} animationType="fade" transparent>
        <View style={[styles.modalOverlay, { justifyContent: 'center', alignItems: 'center' }]}>
          {selectedLoan && (
            <Animated.View entering={ZoomIn} style={[styles.premiumModalContent]}>
              <View style={styles.modalHeader}>
                <Text style={styles.premiumModalTitle}>Registrar Abono</Text>
                <TouchableOpacity onPress={() => setSelectedLoan(null)} style={styles.premiumCloseBtn}>
                  <X size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.premiumAmountContainer}>
                  <Text style={styles.premiumCurrency}>{localization.currency}</Text>
                  <TextInput
                    style={styles.premiumAmountInput}
                    placeholder="0.00"
                    keyboardType="numeric"
                    value={paymentAmount}
                    onChangeText={handlePaymentAmountChange}
                    placeholderTextColor={colors.placeholder}
                    autoFocus
                  />
                </View>
                  <TouchableOpacity style={styles.quickOptionBtn} onPress={() => handlePaymentAmountChange(Number(selectedLoan.installmentAmount).toFixed(2))}>
                    <Text style={styles.quickOptionLabel}>CUOTA</Text>
                    <Text style={styles.quickOptionValue}>{localization.currency} {Number(selectedLoan.installmentAmount).toFixed(2)}</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Método de Pago</Text>
                <View style={styles.methodSelector}>
                  {[
                    { id: 'efectivo', label: 'Efectivo', color: colors.primary },
                    { id: 'yape', label: 'Yape', color: '#742284' },
                    { id: 'banco', label: 'Banco', color: '#008E3B' }
                  ].map((m) => (
                    <TouchableOpacity 
                      key={m.id}
                      onPress={() => setPaymentMethod(m.id)}
                      style={[
                        styles.methodBtn, 
                        paymentMethod === m.id && { backgroundColor: m.color + '15', borderColor: m.color }
                      ]}
                    >
                      <Text style={[styles.methodBtnText, paymentMethod === m.id && { color: m.color }]}>{m.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity style={styles.premiumMainBtn} onPress={handleFinalPayment} disabled={isSaving}>
                  <LinearGradient colors={[colors.primary, colors.primary]} style={styles.premiumMainBtnGradient}>
                    {isSaving ? <ActivityIndicator color="white" /> : <Text style={styles.premiumMainBtnText}>CONFIRMAR</Text>}
                  </LinearGradient>
                </TouchableOpacity>
              </ScrollView>
            </Animated.View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 44 : 20,
    paddingBottom: 12,
  },
  headerTitle: { fontSize: 20, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 6,
    paddingHorizontal: 16,
    height: 52,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, marginLeft: 10, color: colors.text, fontSize: 15, fontWeight: '600' },
  filterRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 14, marginBottom: 6 },
  filterTab: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  filterTabText: { fontSize: 11, fontWeight: '900', color: colors.subtext, letterSpacing: 0.8 },
  filterTabTextActive: { color: colors.onPrimary },
  list: { paddingBottom: 100, paddingTop: 12 },
  loanCard: { backgroundColor: colors.card, marginHorizontal: 4, marginBottom: 10, padding: 14, borderRadius: 22, borderWidth: 1.2, borderColor: colors.border },
  clientAvatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.primary + '40',
  },
  avatarText: { fontSize: 24, fontWeight: "900", color: colors.primary },
  clientName: { fontSize: 20, fontWeight: "900", color: colors.text, letterSpacing: -0.3 },
  premiumLabelRow: { marginTop: 6 },
  solidBalanceBox: { alignItems: "flex-end" },
  solidBalanceLabel: { color: colors.subtext, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  solidBalanceValue: { color: colors.text, fontSize: 18, fontWeight: "900", letterSpacing: -0.5 },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1.5,
    borderTopColor: colors.border,
  },
  mainActionBtn: { 
    paddingHorizontal: 18, 
    paddingVertical: 12, 
    borderRadius: 14, 
    borderWidth: 1.5,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  mainActionText: { fontSize: 12, fontWeight: "900", letterSpacing: 0.5 },
  iconActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  empty: { flex: 1, justifyContent: "center", alignItems: "center", marginTop: 80, paddingHorizontal: 40 },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: { 
    color: colors.text, 
    fontSize: 18, 
    fontWeight: '900', 
    textAlign: 'center',
    lineHeight: 24,
    letterSpacing: -0.5,
  },
  emptySubBtn: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primary + "15",
    borderWidth: 1,
    borderColor: colors.primary,
  },
  emptySubBtnText: {
    color: colors.primary,
    fontWeight: "900",
    fontSize: 14,
  },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "flex-end" },
  label: { color: colors.subtext, fontSize: 13, fontWeight: "700", marginBottom: 6 },
  amountInput: { backgroundColor: colors.cardElevated, borderRadius: 16, paddingHorizontal: 16, height: 60, color: colors.primary, fontSize: 26, fontWeight: "900", borderWidth: 1.5, borderColor: colors.primary + '40', marginBottom: 20 },
  payBtn: { backgroundColor: colors.primary, height: 60, borderRadius: 18, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10 },
  payBtnText: { color: colors.onPrimary, fontSize: 16, fontWeight: "900", letterSpacing: 0.5 },
  previewLabel: { color: colors.subtext, fontSize: 12, fontWeight: "800", marginTop: 14, marginBottom: 6 },
  previewInput: { backgroundColor: colors.cardElevated, borderRadius: 12, padding: 14, color: colors.text, fontSize: 16, fontWeight: "700", borderWidth: 1, borderColor: colors.border },
  premiumModalContent: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    padding: 28,
    paddingBottom: Platform.OS === 'ios' ? 44 : 28,
    borderTopWidth: 1,
    borderTopColor: colors.primary + '30',
    elevation: 30,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
  },
  premiumModalTitle: { color: colors.text, fontSize: 20, fontWeight: "900", letterSpacing: -0.5 },
  premiumModalSub: { color: colors.subtext, fontSize: 13, fontWeight: "600", marginTop: 3 },
  premiumCloseBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.cardElevated, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: colors.border },
  premiumAmountContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 24,
    backgroundColor: colors.cardElevated,
    borderRadius: 20,
    paddingVertical: 18,
    borderWidth: 1.5,
    borderColor: colors.primary + '40',
  },
  premiumCurrency: { fontSize: 26, fontWeight: "900", color: colors.primary, marginRight: 8 },
  premiumAmountInput: { fontSize: 50, fontWeight: "900", color: colors.text, textAlign: "center" },
  quickOptionsRow: { flexDirection: "row", gap: 10, marginBottom: 24 },
  quickOptionBtn: {
    flex: 1,
    backgroundColor: colors.cardElevated,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.primary + '30',
    alignItems: "center",
  },
  quickOptionLabel: { fontSize: 9, fontWeight: "900", color: colors.subtext, letterSpacing: 1, marginBottom: 5 },
  quickOptionValue: { fontSize: 15, fontWeight: "900", color: colors.primary },
  premiumMainBtn: { height: 60, borderRadius: 18, overflow: "hidden" },
  premiumMainBtnGradient: { flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10 },
  premiumMainBtnText: { color: "white", fontSize: 17, fontWeight: "900", letterSpacing: 1 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardElevated,
    borderRadius: 16,
    paddingHorizontal: 15,
    height: 54,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, marginLeft: 12, color: colors.text, fontSize: 16, fontWeight: '700' },
  methodSelector: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  methodBtn: { flex: 1, paddingVertical: 12, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', backgroundColor: colors.cardElevated },
  methodBtnText: { fontSize: 11, fontWeight: '900', color: colors.subtext },
});

import { ChevronRight } from "lucide-react-native";
