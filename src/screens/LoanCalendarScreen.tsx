import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Platform,
  Modal,
  TextInput,
  TouchableWithoutFeedback,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  ChevronLeft,
  Calendar as CalendarIcon,
  CheckCircle,
  XCircle,
  Clock,
  Save,
  AlertCircle,
  User,
  ClipboardList,
  Edit2,
  CalendarDays,
  Banknote,
  MessageCircle,
  X,
  Pencil,
  ChevronRight,
  FileText,
  Share2,
  Wifi,
  WifiOff,
} from "lucide-react-native";
import { db } from "../firebase";
import { useAlert } from "../contexts/AlertContext";
import { useTheme } from "../contexts/ThemeContext";
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addDays,
  parseISO
} from "date-fns";
import { es } from "date-fns/locale";
import { LoanService } from "../services/LoanService";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";

// ─── HELPER: Fecha local Latinoamérica (sin drift UTC) ───────────────────────
// Usa el reloj local del dispositivo → correcto en Perú, Colombia, México, etc.
const getLocalDateStr = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// Componente de Día Memoizado para máximo rendimiento
const CalendarDay = React.memo(({ 
  date, 
  isCurrent, 
  instIndex, 
  instStatus, 
  isStart, 
  isToday, 
  colors, 
  styles, 
  onPress, 
  onLongPress 
}: any) => {
  const getStatusColor = (status: string) => {
    if (status === "paid") return colors.primary;
    if (status === "partial") return "#f59e0b";
    if (status === "overdue") return colors.danger;
    return colors.border;
  };

  const getStatusIcon = (status: string) => {
    if (status === "paid") return <CheckCircle size={14} color="white" />;
    if (status === "overdue") return <XCircle size={14} color="white" />;
    return null;
  };

  const statusCol = getStatusColor(instStatus || "pending");

  return (
    <TouchableOpacity
      activeOpacity={isStart ? 1 : 0.7}
      style={[styles.calDay, !isCurrent && { opacity: 0.15 }]}
      onPress={() => onPress(date)}
      onLongPress={() => !isStart && instIndex !== undefined && onLongPress(instIndex)}
    >
      <View style={[
        styles.calDayInner,
        !isStart && instStatus && { backgroundColor: statusCol, borderColor: statusCol },
        !isStart && instStatus === "pending" && { backgroundColor: colors.cardElevated, borderColor: colors.border },
        isStart && { backgroundColor: "#facc15", borderColor: "#f59e0b", borderWidth: 2 },
        !isStart && isToday && !instStatus && { borderColor: colors.primary, borderWidth: 1 }
      ]}>
        <Text style={[
          styles.calDayNum, 
          { color: isCurrent ? colors.text : colors.subtext },
          !isStart && instStatus && instStatus !== "pending" && { color: 'white', fontWeight: '900' },
          !isStart && isToday && { color: colors.primary, fontWeight: '900' },
          isStart && { color: '#000', fontWeight: '900' }
        ]}>
          {format(date, "d")}
        </Text>

        {isStart && (
          <Text style={{ fontSize: 6, fontWeight: '900', color: '#000', marginTop: 1, letterSpacing: 0.3 }}>ENTREGA</Text>
        )}

        {!isStart && instIndex !== undefined && (
          <View style={styles.instIndexBadge}>
            <Text style={[styles.instIndexText, instStatus !== "pending" && { color: 'rgba(255,255,255,0.7)' }]}>{instIndex + 1}</Text>
          </View>
        )}

        {!isStart && instStatus && instStatus !== "pending" && (
          <View style={styles.statusIconFloating}>
             {getStatusIcon(instStatus)}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
});

export const LoanCalendarScreen = ({ route, navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const { loanId } = route?.params || {};
  const { showAlert } = useAlert();
  const [loan, setLoan] = useState<any>(null);
  const [schedule, setSchedule] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editStatus, setEditStatus] = useState("pending");
  const [editDate, setEditDate] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editMethod, setEditMethod] = useState("yape");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [pendingSync, setPendingSync] = useState<any[] | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const pendingSyncRef = useRef<any[] | null>(null);
  const lastInteractionRef = useRef<number>(0);

  useEffect(() => {
    pendingSyncRef.current = pendingSync;
  }, [pendingSync]);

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
    if (!loanId) {
      setLoading(false);
      showAlert({ title: "Error", message: "ID no válido", type: "error" });
      navigation.goBack();
      return;
    }
    
    const unsub = db.collection("loans").doc(loanId).onSnapshot((snap) => {
      if (snap.exists) {
        const data = snap.data();
        if (!data) {
          setLoading(false);
          return;
        }
        
        // ACTUALIZACIÓN LOCAL-FIRST:
        // Si el usuario está interactuando (hizo click hace menos de 3 seg),
        // ignoramos la actualización de la nube para evitar que los cuadros "brinquen" o parpadeen.
        const now = Date.now();
        const isInteracting = now - lastInteractionRef.current < 3000;

        // Actualizamos metadatos del préstamo
        setLoan((prev: any) => {
          return { id: snap.id, ...data };
        });

        // Solo actualizamos el cronograma si NO hay interacción reciente
        setSchedule((prev: any) => {
           if (isInteracting) return prev; 
           if (data.schedule && JSON.stringify(prev) === JSON.stringify(data.schedule)) return prev;
           return data.schedule || [];
        });
      } else {
        showAlert({ title: "Error", message: "No se encontró el préstamo", type: "error" });
        navigation.goBack();
      }
      setLoading(false);
    }, (error) => {
      console.error("onSnapshot error:", error);
      setLoading(false);
    });

    return () => unsub();
  }, [loanId]);

  const stats = useMemo(() => {
    if (!loan) return { paidCount: 0, overdueCount: 0, remainingBalance: 0, progress: 0, amountPaid: 0 };
    return LoanService.calculateLoanStats({ ...loan, schedule });
  }, [loan, schedule]);

  const scheduleMap = useMemo(() => {
    const map = new Map<string, any>();
    schedule.forEach((s, index) => {
      if (s.date) map.set(s.date, { ...s, index });
    });
    return map;
  }, [schedule]);

  // ─── BACKGROUND SYNC: Called AFTER UI update, never awaited on the UI thread ────
  const performSync = (newSchedule: any[], loanRef: any) => {
    if (!loanId || !loanRef) return;
    const newStats = LoanService.calculateLoanStats({ ...loanRef, schedule: newSchedule });
    // Fire-and-forget — never block the UI
    db.collection("loans").doc(loanId).update({
      schedule: newSchedule,
      balance: newStats.remainingBalance,
      paidCount: newStats.paidCount,
      overdueCount: newStats.overdueCount,
      status: newStats.isPaid ? "paid" : "active"
    }).catch((e: any) => console.warn("[Sync] Loan update failed:", e));
  };

  // Debounced pendingSync for batching rapid taps
  useEffect(() => {
    if (!pendingSync) return;
    const timer = setTimeout(() => {
      performSync(pendingSync, loan);
      setPendingSync(null);
    }, 500);
    return () => clearTimeout(timer);
  }, [pendingSync]);

  // AUTO-FINALIZE: Ensure status is 'paid' if balance is 0
  useEffect(() => {
    if (loan && loan.status === "active" && stats.remainingBalance <= 1 && schedule.length > 0) {
      performSync(schedule, loan);
    }
  }, [loan?.status, stats.remainingBalance]);

  // REAL STATUS: Reads directly from Firebase — NO visual faking.
  // The receipt will always match what you see in the calendar.
  const getComputedStatus = (inst: any) => inst?.status || "pending";

  const getStatusColor = (status: string) => {
    if (status === "paid") return colors.primary;   // BLUE
    if (status === "partial") return "#f59e0b";     // YELLOW
    if (status === "overdue") return colors.danger; // RED
    return colors.border;                           // GRAY
  };

  const getStatusIcon = (status: string) => {
    if (status === "paid") return <CheckCircle size={14} color="white" />;
    if (status === "overdue") return <XCircle size={14} color="white" />;
    return null;
  };

  // ─── TOGGLE: INSTANT UI first, then background Firebase sync ────────────────
  const toggleStatus = (index: number) => {
    if (loading) return;
    lastInteractionRef.current = Date.now();
    const now = new Date();
    const todayStr = getLocalDateStr();

    const item = schedule[index];
    if (!item) return;

    // Block disbursement day
    const disbursementDate = loan?.startDate ? loan.startDate.split('T')[0] : null;
    if (item.date === disbursementDate) {
      showAlert({ title: "Día de Entrega", message: "El día de desembolso no se puede marcar como pagado.", type: "info" });
      return;
    }

    let nextStatus = "pending";
    if (item.status === "pending") nextStatus = "paid";
    else if (item.status === "paid") nextStatus = "overdue";
    else nextStatus = "pending";

    const isPaid = nextStatus === "paid";
    const amount = isPaid ? (Number(loan?.installmentAmount) || Number(item.amount) || 0) : 0;
    const method = isPaid ? "yape" : null;

    const updatedItem = {
      ...item,
      status: nextStatus,
      paidAt: isPaid ? now.toISOString() : null,
      paidAmount: amount,
      paymentMethod: method,
    };

    // 1. INSTANT UI UPDATE — no waiting
    const newSchedule = [...schedule];
    newSchedule[index] = updatedItem;
    setSchedule(newSchedule);

    // 2. BACKGROUND: record payment in payments collection (non-blocking)
    if (isPaid) {
      const paymentId = `CAL-${loan.id}-${index}-${now.getTime()}`;
      db.collection("payments").doc(paymentId).set({
        id: paymentId,
        loanId: loan.id,
        clientId: loan.clientId,
        clientName: loan.clientName,
        amount,
        date: item.date || todayStr,
        method,
        installmentNum: index + 1,
        createdAt: now.toISOString(),
        ownerId: loan.ownerId,
        isFromCalendar: true,
      }).catch((e: any) => console.warn("[Payment] Background write failed:", e));
    }

    // 3. BACKGROUND: debounced loan schedule sync
    setPendingSync(newSchedule);
  };

  const openEditModal = (index: number) => {
    const item = schedule[index];
    setSelectedDayIndex(index);
    setEditStatus(item.status);
    setEditDate(item.paidAt ? format(parseISO(item.paidAt), "yyyy-MM-dd") : (item.date || ""));
    setEditAmount(String(item.paidAmount || ""));
    setEditMethod(item.paymentMethod || "yape");
    setIsEditModalOpen(true);
  };

  const saveEdit = () => {
    if (selectedDayIndex === null) return;
    lastInteractionRef.current = Date.now();
    const newSchedule = [...schedule];
    const amount = parseFloat(editAmount) || 0;
    const now = new Date();
    
    // IMPORTANTE: Mantenemos la fecha original de la cuota (date) para que no se mueva en el calendario
    // editDate ahora solo sirve para registrar cuándo se pagó (paidAt)
    const originalItem = newSchedule[selectedDayIndex];
    const paidAt = (editStatus === "paid" || editStatus === "partial") 
      ? (editDate ? new Date(editDate + "T12:00:00").toISOString() : now.toISOString()) 
      : null;

    newSchedule[selectedDayIndex] = {
      ...originalItem,
      status: editStatus,
      paidAmount: amount,
      paidAt: paidAt,
      paymentMethod: (editStatus === "paid" || editStatus === "partial") ? editMethod : null
    };

    setSchedule(newSchedule);
    setIsEditModalOpen(false);

    (async () => {
      try {
        if (editStatus === "paid" || editStatus === "partial") {
          const paymentId = `CAL-EDIT-${loan.id}-${selectedDayIndex}-${now.getTime()}`;
          const todayStr = getLocalDateStr();
          const currentStats = LoanService.calculateLoanStats({ ...loan, schedule: newSchedule });
          const paymentDate = editDate || originalItem.date || todayStr;
          
          await db.collection("payments").doc(paymentId).set({
            id: paymentId,
            loanId: loan.id,
            clientId: loan.clientId,
            clientName: loan.clientName,
            amount: amount,
            date: paymentDate,
            method: editMethod,
            installmentNum: currentStats.paidCount,
            createdAt: now.toISOString(),
            ownerId: loan.ownerId,
            isFromCalendar: true
          });
        }
        setPendingSync(newSchedule);
      } catch (error) {
        console.error("Error al guardar edición", error);
      }
    })();
  };

  const handleShareDayReceipt = () => {
    if (selectedDayIndex === null) return;
    const item = schedule[selectedDayIndex];
    if (item.status !== "paid" && item.status !== "partial") {
      showAlert({ title: "Sin pago", message: "Solo se pueden generar recibos de cuotas pagadas.", type: "warning" });
      return;
    }

    navigation.navigate("Receipt", {
      loan: { ...loan, schedule, remainingBalance: stats.remainingBalance },
      paymentInfo: {
        amount: item.paidAmount || item.amount || loan.installmentAmount,
        method: item.paymentMethod || "yape",
        date: item.paidAt ? item.paidAt.split('T')[0] : (item.date || ""),
        installmentNum: selectedDayIndex + 1
      },
      type: "payment"
    });
    setIsEditModalOpen(false);
  };

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  const getCalendarDays = () => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  };

  const handleDayPress = (date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    const inst = scheduleMap.get(dateStr);
    
    // Bloquear si es el día de entrega
    const disbursementDate = loan?.startDate ? String(loan.startDate).split('T')[0] : null;
    if (dateStr === disbursementDate) {
      showAlert({ title: "Día de Entrega", message: "El día de desembolso no se puede marcar como pagado.", type: "info" });
      return;
    }

    if (inst) {
      toggleStatus(inst.index);
    } else {
      showAlert({
        title: "Día sin cuota",
        message: "¿Deseas asignar un cobro extra para este día?",
        type: "info",
        onConfirm: () => {
          lastInteractionRef.current = Date.now();
          const newSchedule = [...schedule, {
            date: dateStr,
            status: "paid",
            amount: loan.installmentAmount || 0,
            paidAmount: loan.installmentAmount || 0,
            paidAt: new Date().toISOString()
          }].sort((a, b) => a.date.localeCompare(b.date));
          setSchedule(newSchedule);
          setPendingSync(newSchedule);
        }
      });
    }
  };

  const calendarDays = useMemo(() => getCalendarDays(), [currentMonth]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Cargando calendario...</Text>
      </View>
    );
  }

  try {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
        
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ marginRight: 10 }}>
              {isOnline ? (
                <Wifi size={20} color="#4ade80" />
              ) : (
                <WifiOff size={20} color={colors.danger} />
              )}
            </View>
            <TouchableOpacity onPress={() => navigation?.goBack?.()} style={styles.backBtn}>
              <ChevronLeft size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
          <View style={styles.headerTitleContainer}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.headerTitle} numberOfLines={1}>{loan?.clientName}</Text>
              {stats.remainingBalance <= 1 && (
                <View style={{ backgroundColor: "#10b981", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 }}>
                  <Text style={{ color: "white", fontSize: 8, fontWeight: "900" }}>PAGADO</Text>
                </View>
              )}
            </View>
            <Text style={styles.headerSub}>Control de Tarjetas • {loan?.frequency?.toUpperCase()}</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity 
              onPress={() => navigation?.navigate?.("Receipt", { 
                loan: { ...loan, schedule, remainingBalance: stats.remainingBalance }, 
                type: "disbursement" 
              })} 
              style={[styles.receiptBtn, { borderColor: "#fbbf24", backgroundColor: "#fbbf2415" }]}
            >
              <Banknote size={18} color="#fbbf24" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {stats.remainingBalance <= 1 && (
            <Animated.View entering={FadeInDown} style={{ backgroundColor: "#10b98120", padding: 15, borderRadius: 20, marginBottom: 20, borderWidth: 1, borderColor: "#10b98140", flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ backgroundColor: "#10b981", width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle size={24} color="white" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: "white", fontWeight: "900", fontSize: 16 }}>Préstamo Finalizado</Text>
                <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>Este crédito ha sido pagado totalmente.</Text>
              </View>
            </Animated.View>
          )}

          <View style={styles.summaryDash}>
            <View style={styles.dashItem}>
              <Text style={styles.dashLabel}>PAGADO</Text>
              <Text style={styles.dashValue}>{stats.paidCount}</Text>
            </View>
            <View style={[styles.dashItem, { borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 15 }]}>
              <Text style={styles.dashLabel}>ATRASOS</Text>
              <Text style={[styles.dashValue, { color: colors.danger }]}>{stats.overdueCount}</Text>
            </View>
            <View style={[styles.dashItem, { borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 15 }]}>
              <Text style={styles.dashLabel}>SALDO</Text>
              <Text style={[styles.dashValue, { color: colors.primary }]}>S/ {stats.remainingBalance.toFixed(0)}</Text>
            </View>
          </View>

          <View style={styles.calendarCard}>
            <View style={styles.calendarMonthHeader}>
              <View>
                <Text style={styles.monthName}>{format(currentMonth, "MMMM", { locale: es }).toUpperCase()}</Text>
                <Text style={styles.yearName}>{format(currentMonth, "yyyy")}</Text>
              </View>
              <View style={styles.monthNavActions}>
                <TouchableOpacity onPress={prevMonth} style={styles.monthNavBtn}><ChevronLeft size={20} color={colors.text} /></TouchableOpacity>
                <TouchableOpacity onPress={nextMonth} style={styles.monthNavBtn}><ChevronRight size={20} color={colors.text} /></TouchableOpacity>
              </View>
            </View>

            <View style={styles.weekdaysRow}>
              {["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"].map((day, i) => (
                <View key={i} style={styles.calDay}><Text style={styles.weekdayLabel}>{day}</Text></View>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {calendarDays.map((date, i) => {
                const dateStr = format(date, "yyyy-MM-dd");
                const inst = scheduleMap.get(dateStr);
                const rawStart = loan?.startDate ? String(loan.startDate).split('T')[0] : null;
                const isStart = rawStart ? isSameDay(parseISO(rawStart), date) : false;
                const isCurrent = isSameMonth(date, currentMonth);
                const isToday = isSameDay(date, new Date());
                
                return (
                  <CalendarDay
                    key={dateStr + i}
                    date={date}
                    isCurrent={isCurrent}
                    instIndex={inst?.index}
                    instStatus={inst?.status}
                    isStart={isStart}
                    isToday={isToday}
                    colors={colors}
                    styles={styles}
                    onPress={handleDayPress}
                    onLongPress={openEditModal}
                  />
                );
              })}
            </View>
          </View>

          <View style={styles.actionCenter}>
             <TouchableOpacity 
               onPress={() => {
                 const todayStr = getLocalDateStr();
                 const newSchedule = schedule.map(item => {
                   if (item.date < todayStr && item.status === "pending") {
                     return { ...item, status: "overdue" };
                   }
                   return item;
                 });
                 
                 const hasChanges = JSON.stringify(newSchedule) !== JSON.stringify(schedule);
                 if (hasChanges) {
                   setSchedule(newSchedule);
                   performSync(newSchedule);
                   showAlert({ title: "Sincronizado", message: "Se han marcado las cuotas vencidas como atrasadas.", type: "success" });
                 } else {
                   showAlert({ title: "Sin Cambios", message: "No hay cuotas pendientes de días anteriores.", type: "info" });
                 }
               }} 
               style={styles.premiumActionBtn}
             >
               <View style={[styles.actionIconBox, { backgroundColor: "#8b5cf615" }]}><CheckCircle size={20} color="#8b5cf6" /></View>
               <View style={{ flex: 1 }}><Text style={styles.actionTitle}>Autofijar Atrasos</Text><Text style={styles.actionSub}>Marca días vencidos automáticamente</Text></View>
               <ChevronRight size={20} color={colors.border} />
             </TouchableOpacity>

             <View style={styles.legendPremium}>
                {["paid", "overdue", "pending"].map(s => {
                   const legendLabels: any = { paid: "Pagado", overdue: "Atrasado", pending: "Pendiente" };
                   return (
                     <View key={s} style={styles.legendItemP}>
                       <View style={[styles.legendDot, { backgroundColor: s === 'pending' ? colors.border : getStatusColor(s) }]} />
                       <Text style={styles.legendLabelP}>{legendLabels[s] || s.toUpperCase()}</Text>
                     </View>
                   );
                 })}
                <View style={styles.legendItemP}>
                  <View style={[styles.legendDot, { backgroundColor: '#facc15' }]} />
                  <Text style={styles.legendLabelP}>Día Entrega</Text>
                </View>
             </View>
          </View>
        </ScrollView>

        <Modal visible={isEditModalOpen} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View><Text style={styles.modalTitle}>Editar Cuota #{selectedDayIndex !== null ? selectedDayIndex + 1 : ""}</Text></View>
                <TouchableOpacity onPress={() => setIsEditModalOpen(false)}><XCircle size={24} color={colors.subtext} /></TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.inputLabel}>Estado</Text>
                <View style={styles.statusOptions}>
                  {["pending", "paid", "partial", "overdue"].map((s) => {
                    const labelMap: any = { 
                      pending: "Pendiente", 
                      paid: "Pagado", 
                      partial: "Parcial", 
                      overdue: "Atrasado" 
                    };
                    return (
                      <TouchableOpacity
                        key={s}
                        style={[styles.statusBtn, editStatus === s && { backgroundColor: getStatusColor(s), borderColor: getStatusColor(s) }]}
                        onPress={() => setEditStatus(s)}
                      >
                        <Text style={[styles.statusBtnText, editStatus === s && { color: "white" }]}>
                          {labelMap[s] || s.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                
                <Text style={styles.inputLabel}>Fecha de Pago</Text>
                <TouchableOpacity 
                  onPress={() => setShowDatePicker(true)}
                  style={[styles.inputContainer, { marginBottom: 15 }]}
                >
                  <CalendarIcon size={20} color={colors.primary} />
                  <Text style={[styles.input, { textAlignVertical: 'center', paddingTop: 14 }]}>{editDate || "Seleccionar Fecha"}</Text>
                </TouchableOpacity>

                {showDatePicker && (
                  <DateTimePicker
                    value={editDate ? new Date(editDate + "T12:00:00") : new Date()}
                    mode="date"
                    display="default"
                    onChange={(event, selectedDate) => {
                      setShowDatePicker(false);
                      if (selectedDate) {
                        const y = selectedDate.getFullYear();
                        const m = String(selectedDate.getMonth() + 1).padStart(2, "0");
                        const d = String(selectedDate.getDate()).padStart(2, "0");
                        setEditDate(`${y}-${m}-${d}`);
                      }
                    }}
                  />
                )}

                <Text style={styles.inputLabel}>Monto</Text>
                <View style={styles.inputContainer}>
                  <Banknote size={20} color={colors.primary} />
                  <TextInput style={styles.input} keyboardType="numeric" value={editAmount} onChangeText={setEditAmount} placeholder="0.00" />
                </View>

                {(editStatus === "paid" || editStatus === "partial") && (
                  <View style={{ marginTop: 15 }}>
                    <Text style={styles.inputLabel}>Método de Pago</Text>
                    <View style={styles.methodSelector}>
                      {['efectivo', 'yape', 'banco'].map((m) => (
                        <TouchableOpacity 
                          key={m}
                          onPress={() => setEditMethod(m)}
                          style={[styles.methodBtn, editMethod === m && { borderColor: colors.primary, backgroundColor: colors.primary + '10' }]}
                        >
                          <Text style={[styles.methodBtnText, editMethod === m && { color: colors.primary }]}>{m.toUpperCase()}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 25 }}>
                  <TouchableOpacity style={[styles.saveActionBtn, { flex: 4 }]} onPress={saveEdit}>
                    <Save size={20} color="white" />
                    <Text style={styles.saveActionText}>Guardar</Text>
                  </TouchableOpacity>

                  {(editStatus === "paid" || editStatus === "partial") && (
                    <TouchableOpacity 
                      style={[styles.saveActionBtn, { flex: 2, backgroundColor: '#8b5cf6' }]} 
                      onPress={handleShareDayReceipt}
                    >
                      <Share2 size={20} color="white" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  } catch (err: any) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20 }}>
        <Text style={{ color: "red", fontWeight: "bold" }}>Error de Renderizado:</Text>
        <Text style={{ color: colors.text, marginTop: 10 }}>{err.message}</Text>
        <TouchableOpacity 
          onPress={() => navigation.goBack()}
          style={{ marginTop: 20, padding: 10, backgroundColor: colors.primary, borderRadius: 10 }}
        >
          <Text style={{ color: "white" }}>Regresar</Text>
        </TouchableOpacity>
      </View>
    );
  }
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background },
  loadingText: { color: colors.subtext, marginTop: 15, fontWeight: "800" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: Platform.OS === "android" ? 35 : 12, paddingBottom: 16, backgroundColor: colors.card, borderBottomWidth: 1.2, borderBottomColor: colors.border },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.cardElevated, justifyContent: "center", alignItems: "center", borderWidth: 1.2, borderColor: colors.border },
  headerTitleContainer: { flex: 1, marginLeft: 14 },
  headerTitle: { fontSize: 16, fontWeight: "900", color: colors.text },
  headerSub: { fontSize: 11, color: colors.primary, fontWeight: "800", marginTop: 2 },
  headerActions: { flexDirection: "row", gap: 8 },
  receiptBtn: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.cardElevated, justifyContent: "center", alignItems: "center", borderWidth: 1.5, borderColor: colors.border },
  saveBtn: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center", elevation: 8 },
  summaryDash: { flexDirection: "row", backgroundColor: colors.card, marginHorizontal: 16, marginTop: 12, borderRadius: 22, padding: 14, borderWidth: 1.2, borderColor: colors.border, gap: 12 },
  dashItem: { flex: 1 },
  dashLabel: { fontSize: 8, color: colors.subtext, fontWeight: "900", letterSpacing: 1, marginBottom: 2 },
  dashValue: { fontSize: 14, fontWeight: "900", color: colors.text },
  calendarCard: { backgroundColor: colors.card, marginHorizontal: 16, marginTop: 12, borderRadius: 24, padding: 14, borderWidth: 1.2, borderColor: colors.border },
  calendarMonthHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  monthName: { fontSize: 18, fontWeight: '900', color: colors.text },
  yearName: { fontSize: 12, fontWeight: '800', color: colors.primary },
  monthNavActions: { flexDirection: 'row', gap: 10 },
  monthNavBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.cardElevated, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: colors.border },
  weekdaysRow: { flexDirection: 'row', marginBottom: 15 },
  weekdayLabel: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '900', color: colors.subtext },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
  calDay: { width: '14.28%', aspectRatio: 0.85, justifyContent: 'center', alignItems: 'center', padding: 1 },
  calDayInner: { width: '92%', height: '92%', borderRadius: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1.2 },
  calDayNum: { fontSize: 11, fontWeight: '800' },
  instIndexBadge: { position: 'absolute', top: 4, left: 4 },
  instIndexText: { fontSize: 7, fontWeight: '900', color: colors.subtext, opacity: 0.8 },
  statusIconFloating: { position: 'absolute', bottom: 4, right: 4 },
  actionCenter: { padding: 12 },
  premiumActionBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 20, padding: 12, borderWidth: 1.2, borderColor: colors.border, gap: 12, marginBottom: 16 },
  actionIconBox: { width: 42, height: 42, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  actionTitle: { fontSize: 14, fontWeight: '900', color: colors.text },
  actionSub: { fontSize: 10, color: colors.subtext, fontWeight: '600', marginTop: 1 },
  legendPremium: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  legendItemP: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabelP: { fontSize: 10, fontWeight: '800', color: colors.subtext },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: colors.card, borderTopLeftRadius: 36, borderTopRightRadius: 36, padding: 24, paddingBottom: 40, borderTopWidth: 1.5, borderTopColor: colors.primary + '20' },
  modalTitle: { fontSize: 20, fontWeight: '900', color: colors.text },
  modalBody: { marginTop: 24 },
  inputLabel: { fontSize: 11, fontWeight: '900', color: colors.subtext, marginBottom: 8, textTransform: 'uppercase' },
  statusOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  statusBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.cardElevated },
  statusBtnText: { fontSize: 10, fontWeight: '900', color: colors.subtext },
  inputContainer: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 12 },
  input: { flex: 1, marginLeft: 10, fontSize: 15, fontWeight: '800', color: colors.text },
  saveActionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.primary, height: 55, borderRadius: 18 },
  saveActionText: { color: 'white', fontSize: 15, fontWeight: '900' },
  methodSelector: { flexDirection: 'row', gap: 8 },
  methodBtn: { flex: 1, height: 45, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  methodBtnText: { fontSize: 10, fontWeight: '900', color: colors.subtext },
});
