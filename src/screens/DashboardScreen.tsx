import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Platform,
  Dimensions,
  Linking,
  Modal,
  DeviceEventEmitter,
  TextInput,
  Image,
} from "react-native";
import {
  LayoutDashboard,
  Users,
  CreditCard,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  AlertCircle,
  ChevronRight,
  Menu,
  Bell,
  MessageCircle,
  Siren,
  Banknote,
  Clock,
  FileText,
  MoreVertical,
  CheckCircle,
  Pencil,
  Trash2,
  X,
  Phone,
  PlusCircle,
  ClipboardList,
  Zap,
  Gift,
  Wifi,
  WifiOff,
} from "lucide-react-native";
import { 
  collection, 
  query, 
  where, 
  onSnapshot,
  doc,
  deleteDoc
} from "@react-native-firebase/firestore";
import { db, auth } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useAlert } from "../contexts/AlertContext";
import { localDb } from "../services/localDb";
import { LoanService } from "../services/LoanService";
import { getTodayStr } from "../utils/dateUtils";
import Animated, { 
  FadeInDown, 
  FadeInRight, 
  LinearTransition,
  ZoomIn
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { PremiumLabel } from "../components/PremiumLabel";
import { AddLoanModal } from "../components/AddLoanModal";
import { useLanguage } from "../contexts/LanguageContext";
import { ScreenHeader } from "../components/ScreenHeader";


export const DashboardScreen = ({ navigation }) => {
  const { theme, colors } = useTheme();
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const { t } = useLanguage();
  const styles = useMemo(() => getStyles(colors), [colors]);

  const [loading, setLoading] = useState(true);
  const [loans, setLoans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedFrequency, setSelectedFrequency] = useState("TODOS");
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
  const [actionLoan, setActionLoan] = useState<any>(null);
  const [clients, setClients] = useState([]);
  const [isAddLoanVisible, setIsAddLoanVisible] = useState(false);
  const [initialClientForLoan, setInitialClientForLoan] = useState(null);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = (profile && profile.ownerId) || uid;

    // LOCAL DATA LOAD (Nativo Local)
    const loadLocal = async () => {
      const cachedClients = await localDb.getAll("clients_cache_" + targetUid);
      const cachedLoans = await localDb.getAll("loans_cache_" + targetUid);
      const cachedPayments = await localDb.getAll("payments_cache_" + targetUid);
      if (cachedClients.length > 0) setClients(cachedClients);
      if (cachedLoans.length > 0) setLoans(cachedLoans);
      if (cachedPayments.length > 0) setPayments(cachedPayments);
      if (cachedLoans.length > 0) setLoading(false);
    };
    loadLocal();

    // Listen to Clients
    const qClients = query(collection(db, "clients"), where("ownerId", "==", targetUid));
    const unsubClients = onSnapshot(qClients, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setClients(data);
      localDb.saveFullCollection("clients_cache_" + targetUid, data);
    });

    // Listen to Loans
    const qLoans = query(collection(db, "loans"), where("ownerId", "==", targetUid));
    const unsubLoans = onSnapshot(qLoans, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const deduped = LoanService.getDeduplicatedLoans(data);
      setLoans(deduped);
      setLoading(false);
      localDb.saveFullCollection("loans_cache_" + targetUid, deduped);
    });

    // Listen to Payments
    const qPayments = query(collection(db, "payments"), where("ownerId", "==", targetUid));
    const unsubPayments = onSnapshot(qPayments, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPayments(data);
      localDb.saveFullCollection("payments_cache_" + targetUid, data);
    });

    return () => {
      unsubClients();
      unsubLoans();
      unsubPayments();
    };
  }, [(profile && profile.ownerId)]);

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

  // AUTO-FIX OVERDUE: Runs automatically when loans are loaded
  useEffect(() => {
    if (loans.length > 0 && !loading) {
      const todayStr = getTodayStr();
      const loansToFix = loans.filter(loan => {
        if (loan.status === "paid" || loan.status === "cancelled") return false;
        return loan.schedule?.some((inst: any) => inst.date < todayStr && inst.status === "pending");
      });

      if (loansToFix.length > 0) {
        console.log(`Auto-scanner: Marking overdue for ${loansToFix.length} loans`);
        loansToFix.forEach(async (loan: any) => {
          const newSchedule = loan.schedule.map((inst: any) => {
            if (inst.date < todayStr && inst.status === "pending") {
              return { ...inst, status: "overdue" };
            }
            return inst;
          });
          
          const newStats = LoanService.calculateLoanStats({ ...loan, schedule: newSchedule });
          try {
            await db.collection("loans").doc(loan.id).update({
              schedule: newSchedule,
              balance: newStats.remainingBalance,
              status: newStats.isPaid ? "paid" : "active"
            });
          } catch (err) {
            console.error("Auto-fix error for loan", loan.id, err);
          }
        });
      }
    }
  }, [loans, loading]);


  const handleEditLoan = (loan: any) => {
    setIsActionSheetOpen(false);
    setInitialClientForLoan({ 
      id: loan.clientId, 
      name: loan.clientName,
      phone: loan.clientPhone
    });
    setIsAddLoanVisible(true);
  };

  const openActionSheet = (loan: any) => {
    setActionLoan(loan);
    setIsActionSheetOpen(true);
  };

  const handleRepairData = async () => {
    showAlert({
      title: "Reparación Nativa",
      message: "¿Deseas recalcular todos los saldos y estados de los préstamos basándote en el historial de pagos? Esto corregirá cualquier inconsistencia automáticamente.",
      type: "warning",
      onConfirm: async () => {
        try {
          setLoading(true);
          const allLoans = await db.collection("loans").where("ownerId", "==", targetUid).get();
          const allPayments = await db.collection("payments").where("ownerId", "==", targetUid).get();
          
          await LoanService.repairAllData(
            allLoans.docs.map(d => ({ id: d.id, ...d.data() })),
            allPayments.docs.map(d => ({ id: d.id, ...d.data() })),
            db
          );
          showAlert({ title: "¡Listo!", message: "Todos los datos han sido sincronizados.", type: "success" });
        } catch (error) {
          showAlert({ title: "Error", message: "No se pudo reparar.", type: "error" });
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const stats = useMemo(() => {
    try {
      const today = getTodayStr();
      
      // 1. DEDUPLICATION: Use the helper to ensure we only count one active loan per client
      const dedupedLoans = LoanService.getDeduplicatedLoans(loans);
      const activeLoans = dedupedLoans.filter(l => l.status !== "paid" && l.status !== "cancelled");
      const activeLoanStats = activeLoans.map(l => LoanService.calculateLoanStats(l));

      // 2. Collected Today
      const collectedToday = payments
        .filter(p => p.date === today)
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

      // 3. Expected Collections Today
      let expectedToday = 0;
      const todaysAgenda: any[] = [];
      
      activeLoans.forEach(loan => {
        const instToday = loan.schedule?.find((s: any) => s.date === today);
        if (instToday) {
          if (instToday.status !== "paid") {
            expectedToday += (Number(instToday.amount) || Number(loan.installmentAmount) || 0);
            todaysAgenda.push({
              ...loan,
              todayInst: instToday
            });
          }
        }
      });
      
      // 4. Projected Interest Logic
      const projectedInterest = activeLoans.reduce((sum, l) => {
        const capital = Number(l.amount) || 0;
        const total = Number(l.totalAmount) || 0;
        return sum + (total - capital);
      }, 0);

      // 5. Recent Activity (Last 10 payments)
      const recentActivity = payments
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 10);

      const progressPercent = (collectedToday + expectedToday) > 0 ? (collectedToday / (collectedToday + expectedToday)) * 100 : 0;

      const totalBalance = activeLoans.reduce((sum, l) => sum + (Number(l.totalAmount) || 0), 0);
      const totalCapital = activeLoans.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
      const totalInterest = activeLoans.reduce((sum, l) => sum + ((Number(l.totalAmount) || 0) - (Number(l.amount) || 0)), 0);
      
      const totalCollected = loans.reduce((acc, l: any) => {
        if (l.status === "cancelled") return acc;
        const schedule = l.schedule || [];
        const loanPaid = schedule.reduce((sAcc: number, inst: any) => sAcc + (Number(inst.paidAmount) || 0), 0);
        return acc + loanPaid;
      }, 0);

      return {
        totalBalance,
        totalCapital,
        totalInterest,
        collectedToday,
        expectedToday,
        projectedInterest,
        progressPercent,
        recentActivity,
        todaysAgenda,
        totalCollected
      };
    } catch (error) {
      console.error("Stats calculation error:", error);
      return { 
        totalBalance: 0, 
        totalCapital: 0, 
        totalInterest: 0, 
        collectedToday: 0, 
        expectedToday: 0, 
        projectedInterest: 0, 
        progressPercent: 0, 
        recentActivity: [], 
        todaysAgenda: [],
        totalCollected: 0
      };
    }
  }, [loans, payments]);

  const handleWhatsApp = (item: any) => {
    const client = clients.find(c => String(c.id).trim() === String(item.clientId).trim());
    const phone = item.clientPhone || client?.phone;
    if (!phone) return showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono", type: "info" });
    const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
    const cleanPhone = normalizePhoneForWhatsApp(phone);
    const msg = `Hola ${item.clientName}, te saludo de PrestaHD respecto a tu préstamo.`;
    Linking.openURL(`whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`).catch(() => {
       Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`);
    });
  };

  const handleCall = (item: any) => {
    const client = clients.find(c => String(c.id).trim() === String(item.clientId).trim());
    const phone = item.clientPhone || client?.phone;
    if (!phone) return showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono", type: "info" });
    Linking.openURL(`tel:${phone}`);
  };

  const handleOpenPayment = (loan: any) => {
    navigation.navigate("Pagos de Hoy", { loanId: loan.id });
  };



  const handleViewReceipt = (item: any) => {
    navigation.navigate("Receipt", { 
      loan: { ...item, id: item.id || item.loanId }, 
      type: "payment" 
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
      <ScreenHeader 
        title="PrestaHD Pro" 
        navigation={navigation}
        rightElement={
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {isOnline ? (
              <Wifi size={18} color="#4ade80" />
            ) : (
              <WifiOff size={18} color={colors.danger} />
            )}
            <TouchableOpacity onPress={() => navigation.navigate("Notifications")}>
              <Bell size={22} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                const { scheduleLocalNotification } = require("../services/NotificationService");
                await scheduleLocalNotification("Prueba", "Esta es una notificación de prueba", 1);
                showAlert({ title: "Enviada", message: "Se ha programado una notificación para dentro de 1 segundo.", type: "info" });
              }}
              style={{ marginLeft: 5 }}
            >
              <Zap size={18} color={colors.primary} />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Main Stats Card */}
        <LinearGradient
          colors={[colors.primary, "#8b5cf6"]}
          style={styles.mainCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardLabel}>{t('total_balance')}</Text>
              <Text style={styles.cardAmount}>S/. {stats.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
              <Text style={styles.cardRestante}>{t('remaining')}: S/. {loans.filter(l => l.status !== "paid" && l.status !== "cancelled").reduce((sum, l) => sum + (Number(l.balance) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
            </View>
            <PremiumLabel 
              text={`S/ ${stats.totalInterest.toFixed(0)} ${t('profit')}`} 
              icon={TrendingUp} 
              color="#4ade80" 
            />
          </View>

          <View style={styles.miniStatsGrid}>
            <View style={styles.miniStatCard}>
              <TrendingUp size={16} color="#4ade80" />
              <View>
                <Text style={styles.miniStatLabel}>{t('profit')}</Text>
                <Text style={styles.miniStatValue}>S/ {stats.totalInterest.toFixed(0)}</Text>
              </View>
            </View>
            <View style={styles.miniStatCard}>
              <Banknote size={16} color="#fbbf24" />
              <View>
                <Text style={styles.miniStatLabel}>{t('capital')}</Text>
                <Text style={styles.miniStatValue}>S/ {stats.totalCapital.toFixed(0)}</Text>
              </View>
            </View>
            <View style={styles.miniStatCard}>
              <CheckCircle size={16} color="#38bdf8" />
              <View>
                <Text style={styles.miniStatLabel}>{t('collected')}</Text>
                <Text style={styles.miniStatValue}>S/ {stats.totalCollected.toFixed(0)}</Text>
              </View>
            </View>
            <View style={styles.miniStatCard}>
              <Users size={16} color="#f472b6" />
              <View>
                <Text style={styles.miniStatLabel}>{t('clients_label')}</Text>
                <Text style={styles.miniStatValue}>{clients.length}</Text>
              </View>
            </View>
          </View>

        </LinearGradient>


        {/* Today's Stats & Goal Summary maintained above for quick overview */}


        {/* Full Client List (Today's Payments Style) */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('client_portfolio')}</Text>
          <TouchableOpacity onPress={() => navigation.navigate("Main", { screen: "Cards" })}>
            <Text style={styles.viewAll}>{t('view_all')}</Text>
          </TouchableOpacity>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          {loans.filter(l => l.status !== "paid" && l.status !== "cancelled").slice(0, 20).map((loan: any, index: number) => {
            const client = clients.find(c => String(c.id).trim() === String(loan.clientId).trim());
            const item = { ...loan, photoURL: client?.photoURL };
            const initial = item.clientName ? item.clientName[0].toUpperCase() : "?";
            
            // Check if has installment today or past
            const today = getTodayStr();
            const hasToday = item.schedule?.some((s: any) => s.date === today && (s.status === "pending" || s.status === "partial"));
            const hasOverdue = item.schedule?.some((s: any) => s.date < today && (s.status === "pending" || s.status === "partial" || s.status === "overdue"));
            
            const statusColor = hasOverdue ? colors.danger : hasToday ? colors.primary : colors.border;
            const badgeText = hasOverdue ? t('overdue_label') : hasToday ? t('payment_today') : null;

            return (
              <Animated.View 
                key={item.id} 
                entering={FadeInDown.delay(index * 50)}
                layout={LinearTransition}
              >
                <View style={[styles.loanCard, (hasToday || hasOverdue) && { borderColor: statusColor + '60', borderWidth: 1.5 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={[styles.clientAvatar, { borderColor: statusColor, overflow: 'hidden' }]}>
                      {item.photoURL ? (
                        <Image source={{ uri: item.photoURL }} style={{ width: '100%', height: '100%' }} />
                      ) : (
                        <Text style={[styles.avatarText, { color: statusColor }]}>{initial}</Text>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={[styles.clientName, { flexShrink: 1 }]} numberOfLines={1}>{item.clientName}</Text>
                        {badgeText && (
                          <PremiumLabel 
                            text={badgeText} 
                            color={statusColor} 
                          />
                        )}
                      </View>
                      <View style={[styles.premiumLabelRow, { flexDirection: 'row', gap: 6, flexWrap: 'wrap' }]}>
                        <PremiumLabel text={item.frequency?.toUpperCase() || "DIARIO"} icon={Clock} color="#64748b" />
                      </View>
                    </View>
                    <View style={styles.solidBalanceBox}>
                      <Text style={styles.solidBalanceTotalLabel}>TOTAL</Text>
                      <Text style={[styles.solidBalanceTotalValue, { color: statusColor === colors.danger ? colors.danger : colors.text }]}>S/ {(Number(item.totalAmount) || Number(item.balance) || 0).toFixed(0)}</Text>
                      {Number(item.totalAmount) > 0 && (
                        <Text style={styles.solidBalanceRestante}>REST. S/ {(Number(item.balance) || 0).toFixed(0)}</Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.cardActions}>
                    <TouchableOpacity 
                      style={[styles.mainActionBtn, { backgroundColor: colors.primary + "10", borderColor: colors.primary }]}
                      onPress={() => handleOpenPayment(item)}
                    >
                      <Text style={[styles.mainActionText, { color: colors.primary }]}>COBRAR</Text>
                    </TouchableOpacity>
                    <View style={styles.iconActions}>
                      <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate("LoanCalendar", { loanId: item.id })}>
                        <Calendar size={14} color={colors.text} />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.iconBtn} onPress={() => handleWhatsApp(item)}>
                        <MessageCircle size={14} color={colors.text} />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.iconBtn} onPress={() => openActionSheet(item)}>
                        <MoreVertical size={14} color={colors.text} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>



      {/* Add Loan Modal */}
      <AddLoanModal
        visible={isAddLoanVisible}
        onClose={() => {
          setIsAddLoanVisible(false);
          setInitialClientForLoan(null);
        }}
        onSuccess={() => {
          setIsAddLoanVisible(false);
          setInitialClientForLoan(null);
          showAlert({ title: "¡Éxito!", message: "Operación realizada correctamente", type: "success" });
        }}
        initialClient={initialClientForLoan}
      />

      {/* Quick Action Sheet */}
      <Modal visible={isActionSheetOpen} animationType="fade" transparent>
        <View style={styles.sheetOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setIsActionSheetOpen(false)} />
          <Animated.View entering={FadeInDown} style={styles.premiumBottomSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={[styles.sheetAvatar, { backgroundColor: colors.primary + "20" }]}>
                  <Text style={[styles.sheetAvatarText, { color: colors.primary }]}>{actionLoan?.clientName?.[0]}</Text>
                </View>
                <View>
                  <Text style={styles.sheetClientName}>{actionLoan?.clientName}</Text>
                  <Text style={styles.sheetSub}>Gestión de Préstamo Activo</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setIsActionSheetOpen(false)} style={styles.sheetCloseBtn}>
                <X size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 400 }}>
              {[
                { icon: Banknote, label: "Cobrar Cuota", sub: "Ir a menú de cuota y pago", color: "#f59e0b", onPress: () => { setIsActionSheetOpen(false); handleOpenPayment(actionLoan); } },
                { icon: Pencil, label: "Editar Préstamo", sub: "Modificar montos, fechas o interés", color: "#3b82f6", onPress: () => handleEditLoan(actionLoan) },
                { icon: PlusCircle, label: "Nuevo Préstamo", sub: "Asignar crédito rápido", color: "#00c288", onPress: () => { setIsActionSheetOpen(false); setInitialClientForLoan({ id: actionLoan?.clientId, name: actionLoan?.clientName }); setIsAddLoanVisible(true); } },
                { icon: ClipboardList, label: "Historial Crediticio", sub: "Ver todos sus préstamos", color: "#00e5ff", onPress: () => { setIsActionSheetOpen(false); navigation.navigate("Main", { screen: "Cards" }); } },
                { icon: Calendar, label: "Ver Calendario", sub: "Cronograma de pagos detallado", color: "#8b5cf6", onPress: () => { setIsActionSheetOpen(false); navigation.navigate("LoanCalendar", { loanId: actionLoan?.id }); } },
              ].map((option, idx) => (
                <TouchableOpacity key={idx} style={styles.sheetOption} onPress={option.onPress}>
                  <View style={[styles.sheetOptionIcon, { backgroundColor: option.color + "15" }]}>
                    <option.icon size={22} color={option.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetOptionLabel}>{option.label}</Text>
                    <Text style={styles.sheetOptionSub}>{option.sub}</Text>
                  </View>
                  <ChevronRight size={18} color={colors.border} />
                </TouchableOpacity>
              ))}
            </ScrollView>
            
            <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setIsActionSheetOpen(false)}>
              <Text style={styles.sheetCancelText}>CANCELAR</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: Platform.OS === "android" ? 44 : 20, paddingBottom: 12 },
  headerTitleBox: { alignItems: "center" },
  headerTitle: { fontSize: 18, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  headerSub: { fontSize: 11, color: colors.primary, fontWeight: "800", letterSpacing: 1 },
  scrollContent: { paddingBottom: 120 },

  // Main Stats Card — dramatic gradient with neon glow
  mainCard: {
    margin: 4,
    borderRadius: 24,
    padding: 16,
    elevation: 20,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 0 },
  cardLabel: { color: "rgba(255,255,255,0.7)", fontSize: 8, fontWeight: "900", letterSpacing: 1.5, marginBottom: 0 },
  cardAmount: { color: "white", fontSize: 22, fontWeight: "900", letterSpacing: -0.5, marginBottom: 0 },
  cardRestante: { color: "rgba(255,255,255,0.75)", fontSize: 8, fontWeight: "800", letterSpacing: 0.5, marginBottom: 2 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.15)", paddingTop: 16, marginTop: 4 },
  cardSubLabel: { color: "rgba(255,255,255,0.6)", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  cardSubValue: { color: "white", fontSize: 15, fontWeight: "900" },

  miniStatsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12, gap: 6 },
  miniStatCard: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: 8,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  miniStatLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 7, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 },
  miniStatValue: { color: 'white', fontSize: 12, fontWeight: '900' },

  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 6, marginTop: 8, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  viewAll: { color: colors.primary, fontWeight: "800", fontSize: 12 },
  emptyBox: { alignItems: "center", padding: 30, backgroundColor: colors.card, marginHorizontal: 8, borderRadius: 24, marginTop: 10, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  emptyText: { color: colors.subtext, fontSize: 15, fontWeight: '600', marginTop: 12 },

  // Client Portfolio Cards — premium dark glass
  loanCard: {
    backgroundColor: colors.card,
    marginHorizontal: 4,
    marginBottom: 8,
    padding: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  clientAvatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.border,
  },
  avatarText: { fontSize: 24, fontWeight: "900" },
  clientName: { fontSize: 18, fontWeight: "900", color: colors.text, letterSpacing: -0.3 },
  premiumLabelRow: { marginTop: 5 },
  solidBalanceBox: { alignItems: "flex-end" },
  solidBalanceTotalLabel: { color: colors.subtext, fontSize: 8, fontWeight: "900", letterSpacing: 0.5 },
  solidBalanceTotalValue: { color: colors.text, fontSize: 22, fontWeight: "900", letterSpacing: -0.8 },
  solidBalanceRestante: { color: colors.subtext, fontSize: 10, fontWeight: '800', marginTop: 1 },
  solidBalanceLabel: { color: colors.subtext, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  solidBalanceValue: { color: colors.text, fontSize: 17, fontWeight: "900", letterSpacing: -0.5 },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  mainActionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1.2 },
  mainActionText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.3 },
  iconActions: { flexDirection: 'row', gap: 7 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },

  // Payment Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", alignItems: "center" },
  premiumModalContent: {
    backgroundColor: colors.card,
    width: '92%',
    borderRadius: 32,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.primary + '30',
    elevation: 30,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  premiumModalTitle: { color: colors.text, fontSize: 20, fontWeight: "900", letterSpacing: -0.5 },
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
  premiumAmountInput: { fontSize: 50, fontWeight: "900", color: colors.text, textAlign: "center", minWidth: 140 },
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

  // Action Sheet
  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  premiumBottomSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 44 : 28,
    borderTopWidth: 1,
    borderTopColor: colors.primary + '20',
  },
  sheetHandle: { width: 44, height: 5, backgroundColor: colors.border, borderRadius: 3, alignSelf: 'center', marginBottom: 22 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  sheetAvatar: { width: 50, height: 50, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  sheetAvatarText: { fontSize: 24, fontWeight: '900' },
  sheetClientName: { color: colors.text, fontSize: 17, fontWeight: '900', letterSpacing: -0.3 },
  sheetSub: { color: colors.subtext, fontSize: 12, fontWeight: '600', marginTop: 2 },
  sheetCloseBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.cardElevated, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  sheetOption: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border + '60' },
  sheetOptionIcon: { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  sheetOptionLabel: { color: colors.text, fontSize: 15, fontWeight: '800' },
  sheetOptionSub: { color: colors.subtext, fontSize: 12, fontWeight: '600', marginTop: 2 },
  sheetCancelBtn: { marginTop: 20, height: 54, borderRadius: 16, backgroundColor: colors.cardElevated, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  sheetCancelText: { color: colors.subtext, fontSize: 15, fontWeight: '900', letterSpacing: 0.5 },

  progressContainer: { marginVertical: 18 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '700' },
  progressValue: { color: 'white', fontSize: 12, fontWeight: '900' },
  progressBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#4ade80', borderRadius: 3 },
});
