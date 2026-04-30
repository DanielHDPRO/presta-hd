import React, { useEffect, useState } from "react";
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
} from "react-native";
import {
  ChevronLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  AlertCircle,
  User,
  Wand2,
  ClipboardList,
  Edit2,
  CalendarDays,
} from "lucide-react-native";
import { db } from "../firebase";
import { doc, updateDoc, onSnapshot, getDoc } from "@react-native-firebase/firestore";
import Animated, { FadeInUp } from "react-native-reanimated";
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

export const LoanCalendarScreen = ({ route, navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { loanId } = route.params;
  const { showAlert } = useAlert();
  const [loan, setLoan] = useState<any>(null);
  const [schedule, setSchedule] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editStatus, setEditStatus] = useState("pending");
  const [editDate, setEditDate] = useState("");
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    if (!loanId) return;
    
    const unsub = onSnapshot(doc(db, "loans", loanId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setLoan(data);
        
        let currentSchedule = [];
        const totalInst = parseInt(data.installments) || 24;

        if (data.schedule && data.schedule.length > 0) {
          currentSchedule = [...data.schedule];
        } else {
          for (let i = 1; i <= totalInst; i++) {
            currentSchedule.push({ day: i, status: "pending" });
          }
        }

        setSchedule(currentSchedule);
      } else {
        showAlert({
          title: "Error",
          message: "No se encontró la información del préstamo",
          type: "error"
        });
        navigation.goBack();
      }
      setLoading(false);
    }, (error) => {
      showAlert({
        title: "Error",
        message: "Error al cargar datos: " + error.message,
        type: "error"
      });
      setLoading(false);
    });

    return () => unsub();
  }, [loanId]);

  // Fetch client name if missing in loan doc
  useEffect(() => {
    const fetchClientName = async () => {
      if (loan && !loan.clientName && loan.clientId) {
        try {
          const clientSnap = await getDoc(doc(db, "clients", loan.clientId));
          if (clientSnap.exists()) {
            setLoan((prev: any) => ({ ...prev, clientName: clientSnap.data().name }));
          }
        } catch (e) {
          console.error("Error fetching client name:", e);
        }
      }
    };
    fetchClientName();
  }, [loan?.clientId, loan?.clientName]);

  const autoFixOverdue = () => {
    if (!loan?.startDate) return;
    
    const startDate = new Date(loan.startDate);
    const today = new Date();
    const daysPassed = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysPassed <= 0) {
      return showAlert({
        title: "Información",
        message: "Aún no han pasado días desde el inicio del préstamo.",
        type: "info"
      });
    }

    const newSchedule = [...schedule];
    let count = 0;
    for (let i = 0; i < Math.min(daysPassed, newSchedule.length); i++) {
      if (newSchedule[i].status === "pending") {
        newSchedule[i].status = "overdue";
        count++;
      }
    }
    
    setSchedule(newSchedule);
    if (count > 0) {
      showAlert({
        title: "Sincronización Lista",
        message: `Se han detectado y marcado ${count} días como atrasados.`,
        type: "success"
      });
    } else {
      showAlert({
        title: "Todo al día",
        message: "No se encontraron nuevos días pendientes por vencer.",
        type: "info"
      });
    }
  };

  const toggleStatus = (index: number) => {
    const newSchedule = schedule.map((item, i) => {
      if (i === index) {
        let nextStatus = "pending";
        if (item.status === "pending") nextStatus = "paid";
        else if (item.status === "paid") nextStatus = "overdue";
        
        const paidAt = nextStatus === "paid" ? new Date().toISOString() : null;
        return { ...item, status: nextStatus, paidAt: paidAt };
      }
      return item;
    });
    setSchedule(newSchedule);
  };

  const openEditModal = (index: number) => {
    const item = schedule[index];
    setSelectedDayIndex(index);
    setEditStatus(item.status);
    setEditDate(item.paidAt ? new Date(item.paidAt).toISOString().split('T')[0] : getInstallmentDate(index, true));
    setIsEditModalOpen(true);
  };

  const saveEdit = () => {
    if (selectedDayIndex === null) return;
    const newSchedule = [...schedule];
    newSchedule[selectedDayIndex] = {
      ...newSchedule[selectedDayIndex],
      status: editStatus,
      paidAt: editStatus === "paid" ? new Date(editDate).toISOString() : null
    };
    setSchedule(newSchedule);
    setIsEditModalOpen(false);
  };

  const sendSpecificReceipt = (index: number) => {
    const item = schedule[index];
    if (item.status !== "paid") {
      showAlert({ title: "Información", message: "Solo puedes enviar recibos de cuotas pagadas.", type: "info" });
      return;
    }

    setIsEditModalOpen(false);

    navigation.navigate("Receipt", { 
      loan: {
        ...loan,
        remainingBalance: totalOutstanding,
        paidInstallments: index + 1, // Specific installment number
        totalInstallments: schedule.length,
      },
      paymentInfo: {
        amount: loan.installmentAmount,
        date: formatDate(item.paidAt || getInstallmentDate(index, true)),
        method: "Efectivo", // Default or could be editable
        installmentNum: index + 1
      }
    });
  };

  const sendFineWarning = (index: number) => {
    setIsEditModalOpen(false);
    
    navigation.navigate("Receipt", { 
      loan: {
        ...loan,
        remainingBalance: totalOutstanding,
        paidInstallments: paidCount,
        totalInstallments: schedule.length,
      },
      paymentInfo: {
        amount: loan.installmentAmount,
        date: getInstallmentDate(index, true),
        installmentNum: index + 1
      },
      type: "fine"
    });
  };

  const handleSave = async () => {
    if (!loanId) return;
    setSaving(true);
    try {
      const writePromise = updateDoc(doc(db, "loans", loanId), {
        schedule: schedule,
      });
      
      setSaving(false);
      showAlert({
        title: "Éxito",
        message: "Calendario guardado correctamente",
        type: "success"
      });
      
      await writePromise;
    } catch (error: any) {
      showAlert({
        title: "Error",
        message: error.message,
        type: "error"
      });
    } finally {
      setSaving(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid": return colors.primary;
      case "overdue": return colors.danger;
      default: return colors.border;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid": return <CheckCircle2 size={12} color={theme === 'dark' ? colors.background : 'white'} />;
      case "overdue": return <XCircle size={12} color="white" />;
      default: return null;
    }
  };

  const getInstallmentDate = (index: number, raw: boolean = false) => {
    if (!loan?.startDate) return "";
    const start = parseISO(loan.startDate.split("T")[0]);
    const freq = loan?.frequency || "diario";
    
    let current: Date;
    if (freq === "semanal") {
      current = addDays(start, (index + 1) * 7);
    } else if (freq === "quincenal") {
      current = addDays(start, (index + 1) * 15);
    } else if (freq === "mensual") {
      current = addMonths(start, (index + 1));
    } else {
      // diario skip sundays logic should match LoanService
      current = new Date(start);
      for (let i = 0; i <= index; i++) {
        current.setDate(current.getDate() + 1);
        if (current.getDay() === 0) {
          current.setDate(current.getDate() + 1);
        }
      }
    }

    if (raw) return format(current, "yyyy-MM-dd");
    return format(current, "dd MMM", { locale: es });
  };

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  const getCalendarDays = () => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  };

  const getDayInstallment = (date: Date) => {
    if (!loan?.startDate || !schedule.length) return null;
    
    // Find if this date matches any installment date
    const foundIndex = schedule.findIndex((_, index) => {
      const instDateStr = getInstallmentDate(index, true);
      return isSameDay(parseISO(instDateStr), date);
    });
    
    return foundIndex !== -1 ? { ...schedule[foundIndex], index: foundIndex } : null;
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "Sin fecha";
    // Avoid timezone shift by adding a safe noon time before parsing
    const d = new Date(dateStr.split("T")[0] + "T12:00:00");
    return d.toLocaleDateString("es-ES", { day: '2-digit', month: '2-digit' });
  };

  const paidCount = schedule.filter(s => s.status === 'paid').length;
  const overdueCount = schedule.filter(s => s.status === 'overdue').length;
  const pendingCount = schedule.filter(s => s.status === 'pending').length;
  const instAmt = loan?.installmentAmount || 0;
  
  const moneyCollected = paidCount * instAmt;
  const moneyOverdue = overdueCount * instAmt;
  const totalOutstanding = (overdueCount + pendingCount) * instAmt;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Cargando calendario...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={colors.header} />
      
      {/* Header Section */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>{loan?.clientName}</Text>
          <View style={styles.dateInfoRow}>
             <Text style={styles.headerSub}>{formatDate(loan?.startDate)} - {formatDate(loan?.endDate)}</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity 
            onPress={() => navigation.navigate("Receipt", { 
              loan: {
                ...loan,
                remainingBalance: totalOutstanding,
                paidInstallments: paidCount,
                totalInstallments: schedule.length,
              } 
            })} 
            style={styles.receiptBtn}
          >
            <ClipboardList size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
            {saving ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <Save size={20} color={colors.onPrimary} />}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.mainContent}>
        {/* Summary Dash - Top (More visible) */}
        <View style={styles.summaryDash}>
          <View style={styles.dashItem}>
            <Text style={styles.dashValue}>{paidCount}</Text>
            <Text style={styles.dashLabel}>PAGOS</Text>
          </View>
          <View style={styles.dashItem}>
            <Text style={[styles.dashValue, { color: colors.danger }]}>{overdueCount}</Text>
            <Text style={styles.dashLabel}>ATRASOS</Text>
          </View>
          <View style={styles.dashItem}>
            <Text style={styles.dashValue}>S/ {moneyCollected.toFixed(0)}</Text>
            <Text style={styles.dashLabel}>COBRADO</Text>
          </View>
          <View style={styles.dashItem}>
            <Text style={[styles.dashValue, { color: colors.primary }]}>S/ {totalOutstanding.toFixed(0)}</Text>
            <Text style={styles.dashLabel}>SALDO</Text>
          </View>
        </View>

        {/* Legend Row */}
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            <Text style={styles.legendText}>Pagado</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.danger }]} />
            <Text style={styles.legendText}>Atraso</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.border }]} />
            <Text style={styles.legendText}>Pendiente</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: "#facc15" }]} />
            <Text style={styles.legendText}>Préstamo</Text>
          </View>
          <TouchableOpacity onPress={autoFixOverdue} style={styles.miniWand}>
            <Wand2 size={12} color="#8b5cf6" />
            <Text style={styles.wandText}>Auto</Text>
          </TouchableOpacity>
        </View>

        {/* Monthly Calendar View */}
        <View style={styles.calendarCard}>
          {/* Month Navigation */}
          <View style={styles.calendarMonthHeader}>
            <TouchableOpacity onPress={prevMonth} style={styles.monthNavBtn}>
              <ChevronLeft size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.monthName}>
              {format(currentMonth, "MMMM yyyy", { locale: es }).toUpperCase()}
            </Text>
            <TouchableOpacity onPress={nextMonth} style={styles.monthNavBtn}>
              <View style={{ transform: [{ rotate: '180deg' }] }}>
                <ChevronLeft size={20} color={colors.text} />
              </View>
            </TouchableOpacity>
          </View>

          {/* Weekday Labels */}
          <View style={styles.weekdaysRow}>
            {["D", "L", "M", "M", "J", "V", "S"].map((day, i) => (
              <Text key={i} style={styles.weekdayLabel}>{day}</Text>
            ))}
          </View>

          {/* Calendar Grid */}
          <View style={styles.calendarGrid}>
            {getCalendarDays().map((date, i) => {
              const installment = getDayInstallment(date);
              const isStartDay = loan?.startDate ? isSameDay(parseISO(loan.startDate), date) : false;
              const isCurrentMonth = isSameMonth(date, currentMonth);
              const isToday = isSameDay(date, new Date());
              
              return (
                <TouchableOpacity
                  key={i}
                  style={[
                    styles.calDay,
                    !isCurrentMonth && { opacity: 0.2 },
                    installment && { backgroundColor: getStatusColor(installment.status) },
                    isStartDay && { backgroundColor: "#facc15" }, // Gold for disbursement day
                    installment?.status === "pending" && !isStartDay && { borderColor: colors.border, borderWidth: 1 },
                    isToday && !installment && !isStartDay && { borderColor: colors.primary, borderWidth: 1 }
                  ]}
                  onPress={() => installment && toggleStatus(installment.index)}
                  onLongPress={() => installment && openEditModal(installment.index)}
                  disabled={!installment && !isCurrentMonth}
                >
                  <Text style={[
                    styles.calDayNum, 
                    { color: installment?.status === "paid" ? colors.background : isCurrentMonth ? colors.text : colors.subtext }
                  ]}>
                    {format(date, "d")}
                  </Text>
                  {installment && (
                    <Text style={[
                      styles.calInstNum, 
                      { color: installment.status === "paid" ? colors.background + "80" : colors.text + "50" }
                    ]}>
                      #{installment.index + 1}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Progress Bar Footer */}
        <View style={styles.footerProgress}>
           <View style={styles.progressLabelRow}>
            <Text style={styles.footerProgressText}>Progreso del Préstamo</Text>
            <Text style={styles.footerProgressPercent}>{Math.round((paidCount / (schedule.length || 1)) * 100)}%</Text>
          </View>
          <View style={styles.progressContainer}>
            <View style={[styles.progressFill, { width: `${(paidCount / (schedule.length || 1)) * 100}%` }]} />
          </View>
        </View>
      </View>

      {/* Edit Day Modal */}
      <Modal visible={isEditModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Editar Cuota #{selectedDayIndex !== null ? selectedDayIndex + 1 : ""}</Text>
                <Text style={styles.modalSub}>Modifica el estado y la fecha del abono</Text>
              </View>
              <TouchableOpacity onPress={() => setIsEditModalOpen(false)}>
                <XCircle size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.inputLabel}>Estado de la Cuota</Text>
              <View style={styles.statusOptions}>
                {["pending", "paid", "overdue"].map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.statusBtn,
                      editStatus === s && { backgroundColor: getStatusColor(s), borderColor: getStatusColor(s) }
                    ]}
                    onPress={() => setEditStatus(s)}
                  >
                    <Text style={[styles.statusBtnText, editStatus === s && { color: s === "paid" ? colors.background : colors.text }]}>
                      {s === "paid" ? "PAGADO" : s === "overdue" ? "ATRASO" : "PENDIENTE"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {editStatus === "paid" && (
                <>
                  <Text style={styles.inputLabel}>Fecha del Abono (AAAA-MM-DD)</Text>
                  <View style={styles.inputContainer}>
                    <CalendarIcon size={18} color={colors.primary} />
                    <TextInput
                      style={styles.input}
                      value={editDate}
                      onChangeText={setEditDate}
                      placeholder="Ej: 2024-04-28"
                      placeholderTextColor={colors.placeholder}
                    />
                  </View>
                  
                  <TouchableOpacity 
                    style={styles.receiptActionBtn}
                    onPress={() => selectedDayIndex !== null && sendSpecificReceipt(selectedDayIndex)}
                  >
                    <ClipboardList size={18} color={colors.onPrimary} />
                    <Text style={styles.receiptActionText}>Enviar Recibo de esta Cuota</Text>
                  </TouchableOpacity>
                </>
              )}

              {editStatus === "overdue" && (
                 <TouchableOpacity 
                  style={[styles.receiptActionBtn, { backgroundColor: colors.danger + "20", borderColor: colors.danger + "40" }]}
                  onPress={() => selectedDayIndex !== null && sendFineWarning(selectedDayIndex)}
                >
                  <AlertCircle size={18} color={colors.danger} />
                  <Text style={[styles.receiptActionText, { color: colors.danger }]}>Enviar Advertencia de Multa</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity style={styles.saveActionBtn} onPress={saveEdit}>
                <Save size={20} color={colors.onPrimary} />
                <Text style={styles.saveActionText}>Actualizar Calendario Local</Text>
              </TouchableOpacity>
              
              <Text style={styles.modalHint}>* Recuerda presionar el botón de guardar arriba para sincronizar con la nube.</Text>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: colors.subtext, marginTop: 10 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 10 : 10,
    paddingBottom: 12,
    backgroundColor: colors.background,
  },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.card, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: colors.border },
  headerTitleContainer: { flex: 1, marginLeft: 12 },
  headerTitle: { fontSize: 17, fontWeight: "900", color: colors.text },
  headerSub: { fontSize: 11, color: colors.subtext, fontWeight: "600" },
  dateInfoRow: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  headerActions: { flexDirection: "row", gap: 8 },
  receiptBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#00e5ff20", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#00e5ff50" },
  saveBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center" },
  
  mainContent: { flex: 1, paddingHorizontal: 10, paddingBottom: 10 },
  
  summaryDash: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: 20,
    paddingVertical: 15,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  dashItem: { flex: 1, alignItems: "center", borderRightWidth: 1, borderRightColor: colors.border },
  dashValue: { fontSize: 16, fontWeight: "900", color: colors.text },
  dashLabel: { fontSize: 8, color: colors.subtext, fontWeight: "800", marginTop: 4 },

  legendRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10, paddingHorizontal: 5 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.subtext, fontSize: 10, fontWeight: "700" },
  miniWand: { flexDirection: "row", alignItems: "center", backgroundColor: colors.secondary + "20", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 4, borderWidth: 1, borderColor: "#8b5cf640" },
  wandText: { color: colors.secondary, fontSize: 10, fontWeight: "900" },

  calendarCard: { flex: 1, backgroundColor: colors.card, borderRadius: 24, padding: 12, borderWidth: 1, borderColor: colors.border },
  calendarMonthHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15, paddingHorizontal: 5 },
  monthName: { fontSize: 14, fontWeight: "900", color: colors.text, letterSpacing: 1 },
  monthNavBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.card, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: colors.border },
  weekdaysRow: { flexDirection: "row", marginBottom: 10 },
  weekdayLabel: { flex: 1, textAlign: "center", fontSize: 10, fontWeight: "800", color: colors.subtext },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  calDay: { width: "13.6%", aspectRatio: 1, borderRadius: 12, justifyContent: "center", alignItems: "center", margin: "0.3%", padding: 2 },
  calDayNum: { fontSize: 14, fontWeight: "900" },
  calInstNum: { fontSize: 7, fontWeight: "900", position: "absolute", top: 4, right: 4 },

  footerProgress: {
    marginTop: 10,
    backgroundColor: colors.card,
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  footerProgressText: { color: colors.subtext, fontSize: 10, fontWeight: "700" },
  footerProgressPercent: { color: colors.primary, fontSize: 10, fontWeight: "900" },
  progressContainer: { height: 6, backgroundColor: colors.background, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.primary },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: colors.card, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 25, borderTopWidth: 1, borderColor: colors.border },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: "900", color: colors.text },
  modalSub: { fontSize: 12, color: colors.subtext, marginTop: 2 },
  modalBody: { gap: 15 },
  inputLabel: { fontSize: 11, fontWeight: "800", color: colors.subtext, textTransform: "uppercase", marginBottom: 5 },
  statusOptions: { flexDirection: "row", gap: 10, marginBottom: 10 },
  statusBtn: { flex: 1, height: 45, borderRadius: 12, borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center", backgroundColor: colors.background },
  statusBtnText: { fontSize: 10, fontWeight: "900", color: colors.subtext },
  inputContainer: { flexDirection: "row", alignItems: "center", backgroundColor: colors.background, borderRadius: 14, paddingHorizontal: 15, height: 55, borderWidth: 1, borderColor: colors.border },
  input: { flex: 1, marginLeft: 10, color: colors.text, fontSize: 16, fontWeight: "600" },
  receiptActionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "#00e5ff20", height: 50, borderRadius: 15, gap: 10, borderWidth: 1, borderColor: colors.primary + "40" },
  receiptActionText: { color: colors.primary, fontWeight: "800", fontSize: 14 },
  saveActionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, height: 55, borderRadius: 15, gap: 10, marginTop: 10 },
  saveActionText: { color: colors.background, fontWeight: "900", fontSize: 16 },
  modalHint: { fontSize: 10, color: colors.subtext, fontStyle: "italic", textAlign: "center", marginTop: 5 },
});

