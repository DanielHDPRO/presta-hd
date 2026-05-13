import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Image,
  Platform,
  Linking,
  ScrollView,
  Modal,
  TextInput,
} from "react-native";
import {
  Menu,
  Phone,
  MessageCircle,
  Clock,
  AlertTriangle,
  ChevronRight,
  User,
  Siren,
  FileWarning,
  Calendar,
  CheckCircle,
  Trash2,
  Sun,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  FileText,
  MoreVertical,
  X,
  ChevronLeft,
  ArrowRight,
  Banknote,
  Wifi,
  WifiOff,
} from "lucide-react-native";

const CalendarIcon = Calendar;
import { db, auth } from "../firebase";
import Animated, { FadeInRight, FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";
import { PremiumLabel } from "../components/PremiumLabel";
import { ScreenHeader } from "../components/ScreenHeader";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../contexts/ThemeContext";
import { getTodayStr } from "../utils/dateUtils";
import { formatShortDate } from "../utils/dateUtils";
import { useAlert } from "../contexts/AlertContext";
import { useAuth } from "../contexts/AuthContext";
import { addNotification } from "../services/NotificationService";
import { LoanService } from "../services/LoanService";
import { localDb } from "../services/localDb";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";

export const OverdueLoansScreen = ({ navigation, route }: any) => {

  const { theme, colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const { profile, user } = useAuth();
  const { showAlert } = useAlert();
  const [loans, setLoans] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Direct Payment States
  const [selectedLoanForPayment, setSelectedLoanForPayment] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  
  const [selectedFrequency, setSelectedFrequency] = useState("TODOS");
  const [paymentMethod, setPaymentMethod] = useState("yape");
  const [localization, setLocalization] = useState({ currency: "S/.", code: "+51" });

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewBalance, setPreviewBalance] = useState("");
  const [previewDate, setPreviewDate] = useState(getTodayStr());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerDate, setDatePickerDate] = useState(new Date());

  useEffect(() => {
    if (route.params?.loanId && loans.length > 0) {
      const loan = loans.find(l => l.id === route.params.loanId);
      if (loan) {
        setSelectedLoanForPayment(loan);
        const instAmt = Number(loan.installmentAmount) || 0;
        setPaymentAmount(instAmt.toFixed(2));
        setPreviewBalance((Number(loan.balance) - instAmt).toFixed(2));
        setPreviewDate(getTodayStr());
        setDatePickerDate(new Date());
        // Only clear once handled
        navigation.setParams({ loanId: undefined });
      }
    }
  }, [route.params?.loanId, loans.length]);

  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const checkConn = async () => {
      try {
        const res = await fetch("https://clients3.google.com/generate_204");
        setIsOnline(res.status === 204);
      } catch (e) {
        setIsOnline(false);
      }
    };
    checkConn();
    const interval = setInterval(checkConn, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // ROOT FIX: Depend on user.uid (auth state), not profile.ownerId
    if (!user) return;

    const uid = user.uid;
    const targetUid = profile?.ownerId || uid;

    // Load initial data from Local Cache (Nativo Local)
    const loadLocal = async () => {
      const cachedClients = await localDb.getAll("clients_cache_" + targetUid);
      const cachedLoans = await localDb.getAll("loans_cache_" + targetUid);
      if (cachedClients.length > 0) setClients(cachedClients as any);
      if (cachedLoans.length > 0) {
        setLoans(cachedLoans as any);
        setLoading(false);
      }
    };
    loadLocal();

    // 1. Listen to Clients (PRIVATE to this user)
    const unsubClients = db.collection("clients")
      .where("ownerId", "==", targetUid)
      .onSnapshot(
        (snap) => { 
          const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setClients(data as any);
          localDb.saveFullCollection("clients_cache_" + targetUid, data);
        },
        (err) => { 
          console.log("Clients Sync restricted - Using cache");
        }
      );

    // 2. Listen to Loans (PRIVATE to this user)
    const unsubLoans = db.collection("loans")
      .where("ownerId", "==", targetUid)
      .onSnapshot(
        (snap) => {
          const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setLoans(data as any);
          setLoading(false);
          localDb.saveFullCollection("loans_cache_" + targetUid, data);
        },
        (err) => {
          console.log("Loans Sync restricted - Using cache");
          setLoading(false);
        }
      );

    return () => {
      unsubClients();
      unsubLoans();
    };
  }, [user?.uid, profile?.ownerId]);

  const overdueLoans = useMemo(() => {
    /**
     * 3-layer check to determine if a loan requires collection today:
     * 
     * Layer 1 – SCHEDULE: Any unpaid installment with date ≤ today (catches overdue & today)
     * Layer 2 – FREQUENCY CYCLE: Loan is current but today IS the payment cycle day
     * Layer 3 – FALLBACK: No schedule stored at all → show loan (legacy data)
     */
    const isDueToday = (loan: any): boolean => {
      if (!loan || loan.status === "paid" || loan.status === "cancelled") return false;
      if (Number(loan.balance) <= 0) return false;

      // If user selected a specific frequency, only show due today or overdue
      const schedule = loan.schedule || [];
      const todayStr = getTodayStr();
      const todayDate = new Date(todayStr + "T12:00:00");
      const msPerDay = 1000 * 60 * 60 * 24;

      // Layer 1: Check Schedule for any pending/overdue installment today or past
      const hasPendingInPastOrToday = schedule.some((inst: any) =>
        inst.date <= todayStr && (inst.status === "pending" || inst.status === "partial" || inst.status === "overdue")
      );
      if (hasPendingInPastOrToday) return true;

      // Layer 2: Frequency Cycle (Fallback for up-to-date clients whose collection day is TODAY)
      const freq = (loan.frequency || "diario").toLowerCase();
      if (freq === "diario") return true;

      if (loan.startDate) {
        const start = new Date(loan.startDate.split('T')[0] + "T12:00:00");
        if (freq === "semanal") {
          return todayDate.getDay() === start.getDay();
        }
        if (freq === "quincenal") {
          const diffDays = Math.round((todayDate.getTime() - start.getTime()) / msPerDay);
          return diffDays > 0 && diffDays % 15 === 0;
        }
        if (freq === "mensual") {
          return todayDate.getDate() === start.getDate();
        }
      }

      // Layer 3: Legacy Fallback
      if (schedule.length === 0) return true;

      return false;
    };

    try {
      // 1. Filter out completely inactive loans first
      const activeLoans = loans.filter(l => l && l.status !== "paid" && l.status !== "cancelled");
      
      // 2. Remove duplicates by ID
      const uniqueSource = Array.from(new Map(activeLoans.map(l => [l.id, l])).values());

      // 3. Filter by frequency and due today
      const eligibleLoans = uniqueSource.filter((loan: any) => {
        if (selectedFrequency === "TODOS") return true;
        const freqMatch = (loan.frequency || "diario").toLowerCase() === selectedFrequency.toLowerCase();
        return freqMatch && isDueToday(loan);
      });

      // 4. Group by Client ID to avoid "duplicated clients"
      const groupedByClient = eligibleLoans.reduce((acc: any, loan: any) => {
        const cid = String(loan.clientId).trim();
        if (!acc[cid]) acc[cid] = [];
        acc[cid].push(loan);
        return acc;
      }, {});

      // 5. Map to unified Client-Loan entries
      return Object.values(groupedByClient).map((clientLoans: any) => {
        // If multiple loans, pick the most overdue one as primary for stats, but aggregate balance
        const primaryLoan = clientLoans.sort((a: any, b: any) => {
          const statsA = LoanService.calculateLoanStats(a);
          const statsB = LoanService.calculateLoanStats(b);
          return statsB.daysOverdue - statsA.daysOverdue;
        })[0];

        const client = clients.find(c => String(c.id).trim() === String(primaryLoan.clientId).trim());
        
        // Aggregate balances and items
        const totalBalance = clientLoans.reduce((sum: number, l: any) => sum + (Number(l.balance) || 0), 0);
        const totalInstallment = clientLoans.reduce((sum: number, l: any) => sum + (Number(l.installmentAmount) || 0), 0);
        
        const todayStr = getTodayStr();
        const stats = LoanService.calculateLoanStats(primaryLoan);
        
        const isPaidToday = clientLoans.every((l: any) => 
          (l.schedule || []).some((s: any) => s.date === todayStr && s.status === "paid")
        );

        const overdueItems = clientLoans.flatMap((l: any) => 
          (l.schedule || []).filter((s: any) => 
            s.date < todayStr && (s.status === "pending" || s.status === "partial" || s.status === "overdue")
          )
        );

        const installmentsBehind = overdueItems.length;
        const overdueDatesStr = installmentsBehind > 0 
          ? Array.from(new Set(overdueItems.map((i:any) => formatShortDate(i.date)))).slice(0, 3).join(", ") + (overdueItems.length > 3 ? "..." : "")
          : "";

        return { 
          ...primaryLoan, 
          clientName: primaryLoan.clientName || (client ? client.name : undefined) || "Cliente Desconocido",
          balance: totalBalance,
          installmentAmount: totalInstallment,
          isPaidToday,
          daysOverdue: stats.daysOverdue,
          isOverdue: stats.isOverdue,
          remainingBalance: totalBalance,
          installmentsBehind,
          overdueDates: overdueDatesStr,
          multiLoanCount: clientLoans.length,
          allLoans: clientLoans
        };
      }).sort((a, b) => b.daysOverdue - a.daysOverdue);

    } catch (e) {
      console.error("Memo error:", e);
      return [];
    }
  }, [loans, clients, selectedFrequency]);

  const totalOverdueBalance = overdueLoans.reduce((sum, l) => sum + (Number(l.balance) || 0), 0);
  const realTotalBalance = loans
    .filter((l: any) => l.status !== "paid" && l.status !== "cancelled")
    .reduce((sum: number, l: any) => sum + (Number(l.balance) || 0), 0);


  const handlePaymentAmountChange = (text: string) => {
    setPaymentAmount(text);
    const amount = parseFloat(text);
    if (!isNaN(amount) && selectedLoanForPayment) {
      const currentBalance = Number(selectedLoanForPayment.balance) || 0;
      setPreviewBalance(Math.max(0, currentBalance - amount).toFixed(2));
    } else {
      setPreviewBalance(Number((selectedLoanForPayment ? selectedLoanForPayment.balance : undefined) || 0).toFixed(2));
    }
  };

  const handleFinalPayment = async () => {
    if (!selectedLoanForPayment || !paymentAmount) return;
    const amount = parseFloat(paymentAmount);
    const finalBalance = parseFloat(previewBalance);
    
    if (isNaN(amount) || amount <= 0) return showAlert({ title: "Error", message: "Monto de abono inválido", type: "error" });
    
    setIsSavingPayment(true);
    try {
      const loan = selectedLoanForPayment;
      const paymentId = `pay_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      
      // Smart Allocation and Stats Calculation
      const newSchedule = LoanService.applyPayment(loan, amount, previewDate);
      const stats = LoanService.calculateLoanStats({ ...loan, schedule: newSchedule });

      // Identify which installment was paid (the one matching previewDate or the first one that changed)
      const affectedInstallment = newSchedule.find(s => s.date === previewDate && s.status === "paid") || 
                                 newSchedule.find((s, idx) => s.status === "paid" && (loan.schedule[idx]?.status !== "paid"));

      const paymentData = {
        id: paymentId,
        loanId: loan.id,
        clientId: loan.clientId,
        clientName: loan.clientName,
        amount: amount,
        paymentMethod: paymentMethod,
        previousBalance: Number(loan.balance) || 0,
        newBalance: finalBalance,
        date: previewDate,
        installmentNum: stats.paidCount,
        createdAt: new Date().toISOString(),
        ownerId: (profile ? profile.ownerId : undefined) || auth.currentUser?.uid,
        type: "abono"
      };

      await db.collection("loans").doc(loan.id).update({ 
        schedule: newSchedule,
        balance: stats.remainingBalance,
        status: stats.isPaid ? "paid" : "active"
      });

      addNotification(
        (profile ? profile.ownerId : undefined) || auth.currentUser?.uid || "",
        "Cobro Realizado",
        `Se registró un cobro de ${localization.currency} ${amount} para ${loan.clientName}`,
        "new_client"
      ).catch(() => {});

      showAlert({ title: "¡Éxito!", message: "Abono registrado correctamente", type: "success" });
      
      setIsPreviewing(false);
      setSelectedLoanForPayment(null);
      setPaymentAmount("");

      navigation.navigate("Receipt", { 
        loan: { 
          ...loan, 
          balance: finalBalance,
          remainingBalance: finalBalance,
          schedule: newSchedule,
          installmentsBehind: stats.overdueCount,
          overdueDates: newSchedule
            .filter(s => s.date < previewDate && (s.status === "pending" || s.status === "partial" || s.status === "overdue"))
            .map(s => {
              const { formatShortDate } = require("../utils/dateUtils");
              return formatShortDate(s.date);
            }).join(", ")
        }, 
        paymentInfo: paymentData,
        type: "payment" 
      });

    } catch (e: any) {
      showAlert({ title: "Error", message: e.message, type: "error" });
    } finally {
      setIsSavingPayment(false);
    }
  };

  const handleWhatsApp = (item: any) => {
    if (!item.phone) {
      showAlert({ title: "Sin teléfono", message: "Este cliente no tiene un número registrado.", type: "info" });
      return;
    }
    const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
    const cleanPhone = normalizePhoneForWhatsApp(item.phone);
    const message = `Hola ${item.clientName}, te escribo de PrestaHD Pro respecto a tu cuota vencida.`;
    Linking.openURL(`whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`).catch(() => {
      Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`);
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



  const renderOverdueItem = ({ item, index }: any) => {
    const initial = item.clientName ? item.clientName[0].toUpperCase() : "?";
    
    // Severity Color Logic
    const severityColor = item.daysOverdue === 0 
      ? (item.isPaidToday ? "#4ade80" : colors.primary)
      : (item.daysOverdue <= 3 ? "#f59e0b" : colors.danger);
    
    const severityLabel = item.daysOverdue === 0 
      ? (item.isPaidToday ? "AL DIA" : "PENDIENTE")
      : `${item.daysOverdue} DIAS ATRASO`;
    
    const actionLabel = item.isPaidToday ? "YA PAGÓ" : (item.daysOverdue > 0 ? "COBRAR URGENTE" : "COBRAR");

    return (
      <Animated.View entering={FadeInRight.delay(index * 50)} layout={LinearTransition}>
        <View style={[styles.overdueCard, { borderColor: severityColor + "40" }]}>
          <View style={styles.cardTopRow}>
            <View style={[styles.avatarBox, { backgroundColor: severityColor + "15", overflow: 'hidden' }]}>
              {item.photoURL ? (
                <Image source={{ uri: item.photoURL }} style={{ width: '100%', height: '100%' }} />
              ) : (
                <Text style={[styles.avatarText, { color: severityColor }]}>{initial}</Text>
              )}
            </View>

            <View style={styles.clientMeta}>
              <View style={styles.nameRow}>
                <Text style={[styles.clientName, { flexShrink: 1 }]} numberOfLines={1}>{item.clientName}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                <PremiumLabel 
                  text={item.isPaidToday ? "COBRADO" : item.daysOverdue > 0 ? "ATRASADO" : "PENDIENTE"} 
                  color={item.isPaidToday ? "#00e5ff" : item.daysOverdue > 0 ? "#ef4444" : "#8b949e"} 
                />
                {item.daysOverdue > 0 && (
                  <PremiumLabel text={`${item.daysOverdue} DIAS`} color="#ef4444" />
                )}
                <PremiumLabel text={item.frequency ? item.frequency.toUpperCase() : "DIARIO"} color="#64748b" />
                {item.multiLoanCount > 1 && (
                  <PremiumLabel text={`${item.multiLoanCount} PRÉSTAMOS`} color={colors.primary} />
                )}
              </View>
            </View>

   
            <View style={styles.loanAmountBox}>
              <Text style={styles.loanAmountValue}>{localization.currency} {Number(item.balance).toFixed(2)}</Text>
              <Text style={styles.balanceSub}>{formatShortDate(item.startDate)}</Text>
            </View>
          </View>

          <View style={styles.cardActions}>
            <TouchableOpacity 
              style={[styles.mainActionBtn, { backgroundColor: severityColor + "15", borderColor: severityColor }]}
              onPress={() => {
                if (!item.isPaidToday) {
                  setSelectedLoanForPayment(item);
                  const instAmt = Number(item.installmentAmount) || 0;
                  setPaymentAmount(instAmt.toFixed(2));
                  setPreviewBalance((Number(item.balance) - instAmt).toFixed(2));
                  const { getTodayStr } = require("../utils/dateUtils");
                  setPreviewDate(getTodayStr());
                  setDatePickerDate(new Date());
                }
              }}



            >
              <Text style={[styles.mainActionText, { color: severityColor }]}>{actionLabel}</Text>
            </TouchableOpacity>


            <View style={styles.iconActions}>
              <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate("LoanCalendar", { loanId: item.id })}>
                <CalendarIcon size={18} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn} onPress={() => handleWhatsApp(item)}>
                <MessageCircle size={18} color="#4ade80" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn} onPress={() => handleViewReceipt(item)}>
                <FileText size={18} color={colors.primary} />
              </TouchableOpacity>
              {item.daysOverdue > 0 && (
                <TouchableOpacity 
                  style={[styles.iconBtn, { borderColor: '#ef444440', backgroundColor: '#ef444410' }]} 
                  onPress={() => navigation.navigate("Receipt", { loan: { ...item, remainingBalance: item.balance }, type: "fine" })}
                >
                  <AlertTriangle size={18} color="#ef4444" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Animated.View>
    );
  };

  try {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
        
        <ScreenHeader 
          title="Cartera en Atraso" 
          navigation={navigation}
          rightElement={
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              {isOnline ? (
                <Wifi size={18} color="#4ade80" />
              ) : (
                <WifiOff size={18} color={colors.danger} />
              )}
            </View>
          }
        />

        <View style={styles.summaryBox}>
          <LinearGradient colors={["#1e293b", "#0f172a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.summaryGradient}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryMain}>
                <View style={[styles.iconBadge, { backgroundColor: colors.primary + '20' }]}>
                  <Siren size={20} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.summaryTitle}>PENDIENTE HOY</Text>
                  <Text style={styles.summaryCount}>{overdueLoans.length} Clientes</Text>
                </View>
              </View>
              <View style={styles.summaryValueBox}>
                <Text style={styles.summaryBalanceLabel}>COBRO ESTIMADO</Text>
                <Text style={styles.summaryBalanceValue}>{localization.currency} {totalOverdueBalance.toFixed(2)}</Text>
              </View>
            </View>
            
            <View style={styles.summaryDivider} />
            
            <View style={styles.summaryRow}>
              <View style={styles.summaryMain}>
                <View style={[styles.iconBadge, { backgroundColor: colors.success + '20' }]}>
                  <Banknote size={20} color={colors.success} />
                </View>
                <View>
                  <Text style={styles.summaryTitle}>SALDO REAL TOTAL</Text>
                  <Text style={styles.summaryCount}>Cartera Activa</Text>
                </View>
              </View>
              <View style={styles.summaryValueBox}>
                <Text style={[styles.summaryBalanceLabel, { color: colors.success }]}>CAPITAL + INTERÉS</Text>
                <Text style={[styles.summaryBalanceValue, { color: colors.success }]}>{localization.currency} {realTotalBalance.toFixed(2)}</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        <View style={styles.filterContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {(["TODOS", "diario", "semanal", "quincenal", "mensual"] as const).map((f) => {
              const isActive = selectedFrequency === f;
              return (
                <TouchableOpacity key={f} onPress={() => setSelectedFrequency(f)} style={[styles.filterBtn, isActive && styles.filterBtnActive]}>
                  <Text style={[styles.filterBtnText, isActive && styles.filterBtnTextActive]}>{f.toUpperCase()}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 50 }} />
        ) : (
          <FlatList
            data={overdueLoans}
            keyExtractor={(item) => item.id}
            renderItem={renderOverdueItem}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <CheckCircle size={48} color={colors.success} />
                <Text style={styles.emptyText}>🎉 Todo al día</Text>
              </View>
            )}
          />
        )}

        <Modal visible={!!selectedLoanForPayment} animationType="fade" transparent>
          <View style={styles.modalOverlay}>
            {selectedLoanForPayment && (
              <Animated.View entering={ZoomIn} style={[styles.premiumModalContent, { width: '95%', maxHeight: '90%' }]}>
                <View style={styles.modalHeader}>
                  <View>
                    <Text style={styles.premiumModalTitle}>Registrar Abono</Text>
                    <Text style={styles.premiumModalSub}>{selectedLoanForPayment.clientName}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedLoanForPayment(null)} style={styles.premiumCloseBtn}>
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

                    <View style={styles.quickOptionsRow}>
                      <TouchableOpacity 
                        style={styles.quickOptionBtn}
                        onPress={() => handlePaymentAmountChange(Number(selectedLoanForPayment.installmentAmount).toFixed(2))}
                      >
                        <Text style={styles.quickOptionLabel}>CUOTA</Text>
                        <Text style={styles.quickOptionValue}>{localization.currency} {Number(selectedLoanForPayment.installmentAmount).toFixed(2)}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={styles.quickOptionBtn}
                        onPress={() => handlePaymentAmountChange(Number(selectedLoanForPayment.balance).toFixed(2))}
                      >
                        <Text style={styles.quickOptionLabel}>TOTAL</Text>
                        <Text style={styles.quickOptionValue}>{localization.currency} {Number(selectedLoanForPayment.balance).toFixed(2)}</Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.label, { marginBottom: 10 }]}>Método de Pago</Text>
                    <View style={styles.methodRow}>
                      {["efectivo", "yape", "banco"].map((m) => {
                        const isActive = paymentMethod === m;
                        return (
                          <TouchableOpacity 
                            key={m} 
                            onPress={() => setPaymentMethod(m)} 
                            style={[styles.methodBtn, isActive && styles.methodBtnActive]}
                          >
                            <Text style={[styles.methodBtnText, isActive && styles.methodBtnTextActive]}>
                              {m.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                  <View style={{ gap: 15, marginBottom: 25 }}>
                    <View>
                      <Text style={styles.label}>Día del Cobro / Fecha Recibo</Text>
                      <TouchableOpacity 
                        style={styles.inputContainer}
                        onPress={() => setShowDatePicker(true)}
                      >
                        <Calendar size={18} color={colors.primary} />
                        <Text style={[styles.compactInput, { color: colors.text, paddingVertical: 12 }]}>
                          {previewDate}
                        </Text>
                      </TouchableOpacity>
                      {showDatePicker && (
                        <DateTimePicker
                          value={datePickerDate}
                          mode="date"
                          display="default"
                          onChange={(event, selectedDate) => {
                            setShowDatePicker(false);
                            if (selectedDate) {
                              const { format } = require("date-fns");
                              setDatePickerDate(selectedDate);
                              setPreviewDate(format(selectedDate, "yyyy-MM-dd"));
                            }
                          }}
                        />
                      )}
                    </View>

                    <View>
                      <Text style={styles.label}>Nuevo Saldo Restante</Text>
                      <View style={[styles.inputContainer, { backgroundColor: colors.background + "80" }]}>
                        <Banknote size={18} color={colors.subtext} />
                        <TextInput
                          style={[styles.compactInput, { color: colors.subtext, borderWidth: 0 }]}
                          value={previewBalance}
                          editable={false}
                        />
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity 
                    style={styles.premiumMainBtn} 
                    onPress={handleFinalPayment}
                    disabled={isSavingPayment}
                  >
                    <LinearGradient colors={[colors.primary, "#8b5cf6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.premiumMainBtnGradient}>
                      {isSavingPayment ? <ActivityIndicator color="white" /> : (
                        <>
                          <Text style={styles.premiumMainBtnText}>CONFIRMAR Y GENERAR RECIBO</Text>
                          <ArrowRight size={20} color="white" />
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </ScrollView>
              </Animated.View>
            )}
          </View>
        </Modal>



      </SafeAreaView>
    );
  } catch (err) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Error al cargar pantalla.</Text>
      </View>
    );
  }
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    paddingHorizontal: 16, 
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 20, 
    paddingBottom: 20,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  syncBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: { fontSize: 24, fontWeight: "900", color: colors.text, letterSpacing: -1 },
  
  summaryBox: { 
    marginHorizontal: 16, 
    marginTop: 12,
    marginBottom: 12, 
    borderRadius: 22, 
    overflow: "hidden",
    elevation: 8,
    shadowColor: colors.danger,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10
  },
  summaryGradient: { padding: 16 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryMain: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBadge: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  summaryDivider: { height: 1, backgroundColor: "#ffffff05", marginVertical: 10 },
  summaryTitle: { color: "rgba(255,255,255,0.8)", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  summaryCount: { color: "white", fontSize: 16, fontWeight: "900", marginTop: 1 },
  summaryValueBox: { alignItems: "flex-end" },
  summaryBalanceLabel: { color: "rgba(255,255,255,0.8)", fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  summaryBalanceValue: { color: "white", fontSize: 18, fontWeight: "900", letterSpacing: -0.5 },
  
  filterContainer: { paddingHorizontal: 16, marginBottom: 12 },
  filterBtn: { 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 10, 
    backgroundColor: colors.card, 
    marginRight: 8, 
    borderWidth: 1.5, 
    borderColor: colors.border 
  },
  filterBtnActive: { borderColor: colors.primary, backgroundColor: colors.primaryDim },
  filterBtnText: { fontSize: 12, fontWeight: '800', color: colors.subtext },
  filterBtnTextActive: { color: colors.primary },
  
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  overdueCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 12,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.cardElevated,
  },
  avatarText: { fontSize: 18, fontWeight: "900", color: colors.primary },
  clientMeta: { flex: 1, marginLeft: 12, marginRight: 8 },
  
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.separator,
    paddingTop: 10,
    marginTop: 4,
  },
  mainActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: colors.primary + "10",
    borderColor: colors.primary,
  },
  mainActionText: { fontSize: 10, fontWeight: "900", color: colors.primary, letterSpacing: 0.5 },
  
  iconActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  clientName: { color: colors.text, fontSize: 15, fontWeight: "900", marginBottom: 2, letterSpacing: -0.3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2, flexWrap: 'wrap' },
  loanAmountBox: { alignItems: "flex-end", minWidth: 80 },
  loanAmountValue: { color: colors.text, fontSize: 16, fontWeight: "900", letterSpacing: -0.3 },
  balanceSub: { fontSize: 10, color: colors.danger, marginTop: 2, fontWeight: '800' },
  
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", marginTop: 100, paddingHorizontal: 40 },
  emptyText: { color: colors.text, fontSize: 18, fontWeight: "900", textAlign: "center", letterSpacing: -0.5 },
  emptySub: { color: colors.subtext, fontSize: 14, textAlign: "center", marginTop: 8, fontWeight: "600" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "center", alignItems: "center", padding: 20 },
  // Premium Modal Styles
  premiumModalContent: { 
    backgroundColor: colors.card, 
    width: '100%', 
    borderRadius: 36, 
    padding: 24, 
    borderWidth: 1.5, 
    borderColor: colors.border, 
    elevation: 20, 
    shadowColor: colors.primary, 
    shadowOffset: { width: 0, height: 15 }, 
    shadowOpacity: 0.4, 
    shadowRadius: 25 
  },
  premiumModalTitle: { color: colors.text, fontSize: 22, fontWeight: "900", letterSpacing: -0.8 },
  premiumModalSub: { color: colors.subtext, fontSize: 14, fontWeight: "700", marginTop: 4 },
  premiumCloseBtn: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    backgroundColor: colors.cardElevated, 
    justifyContent: "center", 
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border
  },
  premiumAmountContainer: { 
    flexDirection: "row", 
    alignItems: "center", 
    justifyContent: "center", 
    marginVertical: 32, 
    backgroundColor: colors.background, 
    borderRadius: 24, 
    paddingVertical: 20, 
    borderWidth: 1.5, 
    borderColor: colors.primary + "40" 
  },
  premiumCurrency: { fontSize: 28, fontWeight: "900", color: colors.primary, marginRight: 12 },
  premiumAmountInput: { fontSize: 52, fontWeight: "900", color: colors.text, textAlign: "center", minWidth: 150 },
  
  quickOptionsRow: { flexDirection: "row", gap: 14, marginBottom: 32 },
  quickOptionBtn: { 
    flex: 1, 
    backgroundColor: colors.cardElevated, 
    borderRadius: 20, 
    padding: 14, 
    borderWidth: 1.5, 
    borderColor: colors.border, 
    alignItems: "center" 
  },
  quickOptionLabel: { fontSize: 10, fontWeight: "900", color: colors.subtext, letterSpacing: 1.2, marginBottom: 6 },
  quickOptionValue: { fontSize: 15, fontWeight: "900", color: colors.primary },
  
  premiumMainBtn: { height: 68, borderRadius: 22, overflow: "hidden", elevation: 8, shadowColor: colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12 },
  premiumMainBtnGradient: { flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 12 },
  premiumMainBtnText: { color: "white", fontSize: 18, fontWeight: "900", letterSpacing: 0.5 },
  
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 18,
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  methodRow: { flexDirection: "row", gap: 10, marginBottom: 25 },
  methodBtn: { 
    flex: 1, 
    height: 48, 
    borderRadius: 14, 
    backgroundColor: colors.cardElevated, 
    justifyContent: "center", 
    alignItems: "center", 
    borderWidth: 1.5, 
    borderColor: colors.border 
  },
  methodBtnActive: { borderColor: colors.primary, backgroundColor: colors.primary + "15" },
  methodBtnText: { fontSize: 11, fontWeight: "900", color: colors.subtext },
  methodBtnTextActive: { color: colors.primary },
  label: { fontSize: 11, fontWeight: "900", color: colors.subtext, letterSpacing: 0.5, marginBottom: 8 },
});

