import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Platform,
  Linking,
  Image,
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
} from "lucide-react-native";
import { db, auth } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useAlert } from "../contexts/AlertContext";
import {
  collection,
  query,
  where,
  onSnapshot,
} from "@react-native-firebase/firestore";
import Animated, { FadeInRight } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

export const OverdueLoansScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [overdueLoans, setOverdueLoans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<any[]>([]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";

    // 1. Listen to Clients
    const qClients = isCollector
      ? query(
          collection(db, "clients"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(collection(db, "clients"), where("ownerId", "==", targetUid));

    const unsubClients = onSnapshot(qClients, (snap) => {
      setClients(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });

    // 2. Listen to Loans
    const qLoans = isCollector
      ? query(
          collection(db, "loans"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
          where("status", "==", "active"),
        )
      : query(
          collection(db, "loans"),
          where("ownerId", "==", targetUid),
          where("status", "==", "active"),
        );

    const unsubLoans = onSnapshot(qLoans, (snap) => {
        const allLoans = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as any[];
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];
        
        const overdue = allLoans.filter((loan: any) => {
          const client = clients.find(c => c.id === loan.clientId);

          if (loan.schedule && loan.schedule.length > 0) {
            // Count pending installments that should have been paid by today
            const pendingCount = loan.schedule.filter((s: any) => s.date < todayStr && (s.status === "pending" || s.status === "partial")).length;
            return pendingCount > 0;
          }

          // Fallback to old daily logic
          const startDate = new Date(loan.startDate);
          const daysPassed = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
          if (daysPassed <= 0) return false;
          const expectedPaidAmount = daysPassed * (loan.installmentAmount || 0);
          const actualPaidAmount = loan.totalAmount - loan.balance;
          return actualPaidAmount < (expectedPaidAmount - 1); 
        }).map((loan: any) => {
          const client = clients.find(c => c.id === loan.clientId);
          let installmentsBehind = 0;

          if (loan.schedule && loan.schedule.length > 0) {
            installmentsBehind = loan.schedule.filter((s: any) => s.date < todayStr && (s.status === "pending" || s.status === "partial")).length;
          } else {
            const startDate = new Date(loan.startDate);
            const daysPassed = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
            const expectedPaid = daysPassed * (loan.installmentAmount || 0);
            const actualPaid = loan.totalAmount - loan.balance;
            const deficit = expectedPaid - actualPaid;
            installmentsBehind = Math.max(0, Math.floor(deficit / (loan.installmentAmount || 1)));
          }

          return {
            ...loan,
            clientName: loan.clientName || client?.name || "Cargando...",
            clientPhone: client?.phone || loan.clientPhone || "",
            installmentsBehind,
          };
        }).filter(l => l.installmentsBehind > 0)
        .sort((a, b) => b.installmentsBehind - a.installmentsBehind);

        setOverdueLoans(overdue);
        setLoading(false);
      },
    );

    return () => {
      unsubClients();
      unsubLoans();
    };
  }, [profile?.ownerId, clients.length]);

  const formatCurrency = (val: number) => {
    const num = Number(val) || 0;
    const formatted = num.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, "$&,");
    return `S/ ${formatted}`;
  };

  const handleWhatsApp = (item: any) => {
    if (item.clientPhone) {
      const phone = item.clientPhone.replace(/[^0-9]/g, "");
      const message = `Hola ${item.clientName}, le saludamos de PrestaHD. Notamos que tiene un retraso de ${item.installmentsBehind} cuotas en su préstamo. El saldo pendiente es ${formatCurrency(item.balance)}. Por favor, póngase al día a la brevedad.`;
      Linking.openURL(`whatsapp://send?phone=${phone}&text=${encodeURIComponent(message)}`).catch(() =>
        showAlert({ title: "Error", message: "No se encontró WhatsApp", type: "error" })
      );
    } else {
      showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono registrado", type: "warning" });
    }
  };

  const handleCall = (item: any) => {
    if (item.clientPhone) {
      Linking.openURL(`tel:${item.clientPhone.replace(/[^0-9]/g, "")}`);
    } else {
      showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono registrado", type: "warning" });
    }
  };

  const handleSendWarningReceipt = (item: any) => {
    // Calculate overdue dates from schedule if available
    let overdueDatesStr = "";
    if (item.schedule && item.startDate) {
      const start = new Date(item.startDate);
      const overdue = item.schedule
        .filter((s: any, idx: number) => {
          const date = new Date(start.getTime() + idx * 24 * 60 * 60 * 1000);
          return s.status === "pending" && date < new Date();
        })
        .slice(0, 5) // Limit to 5 dates
        .map((s: any, idx: number) => {
           const d = new Date(start.getTime() + (s.day - 1) * 24 * 60 * 60 * 1000);
           return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
        });
      overdueDatesStr = overdue.join(", ");
    }

    navigation.navigate("Receipt", {
      loan: {
        ...item,
        remainingBalance: item.balance,
        overdueDates: overdueDatesStr || "Varias fechas",
      },
      paymentInfo: {
        amount: item.installmentAmount,
        date: new Date().toLocaleDateString(),
      },
      type: "fine",
    });
  };

  const renderOverdueItem = ({ item, index }: { item: any, index: number }) => (
    <Animated.View
      entering={FadeInRight.delay(index * 100)}
      style={styles.overdueCard}
    >
      <View style={styles.cardContent}>
        {/* Top: Name and Dates in corner */}
        <View style={styles.topSection}>
          <View style={styles.clientInfo}>
            <View style={styles.avatarBox}>
              <User size={20} color={colors.primary} />
            </View>
            <Text style={styles.clientName} numberOfLines={1}>{item.clientName}</Text>
          </View>
          <View style={styles.cornerDates}>
            <View style={styles.dateLabelBadge}>
              <Text style={styles.dateLabelText}>INICIO: {typeof item.startDate === 'string' ? item.startDate.split('T')[0] : 'S/F'}</Text>
            </View>
            <View style={[styles.dateLabelBadge, { backgroundColor: colors.primary + "10" }]}>
              <Text style={[styles.dateLabelText, { color: colors.primary }]}>FIN: {typeof item.endDate === 'string' ? item.endDate.split('T')[0] : 'S/F'}</Text>
            </View>
          </View>
        </View>

        {/* Middle: Balance and Status Badge */}
        <View style={styles.mainInfoRow}>
          <View>
            <Text style={styles.balanceLabel}>SALDO PENDIENTE</Text>
            <Text style={styles.balanceValue}>{formatCurrency(item.balance)}</Text>
          </View>
          <View style={styles.moraBadge}>
            <AlertTriangle size={10} color={colors.warning} />
            <Text style={styles.moraText}>{item.installmentsBehind} VENCIDAS</Text>
          </View>
        </View>

        {/* Bottom: Quick Actions */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.miniActionBtn} onPress={() => handleCall(item)}>
            <Phone size={16} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.miniActionBtn} onPress={() => handleWhatsApp(item)}>
            <MessageCircle size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.miniActionBtn, { backgroundColor: "#ef444410" }]} 
            onPress={() => handleSendWarningReceipt(item)}
          >
            <Siren size={16} color="#ef4444" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.payMainBtn}
            onPress={() => navigation.navigate("Payments", { selectedLoan: item })}
          >
            <Text style={styles.payBtnText}>COBRAR</Text>
            <ChevronRight size={16} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={colors.header} />
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => navigation.openDrawer()}
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: colors.primary + "15",
            borderWidth: 1,
            borderColor: colors.primary + "30",
            justifyContent: "center",
            alignItems: "center",
            overflow: "hidden"
          }}
        >
          {profile?.photoURL ? (
            <Image source={{ uri: profile.photoURL }} style={{ width: "100%", height: "100%" }} />
          ) : (
            <Menu size={22} color={colors.text} />
          )}
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pagos Retrasados</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.summaryBox}>
        <LinearGradient
          colors={[colors.danger + "20", colors.card]}
          style={styles.summaryGradient}
        >
          <View>
            <Text style={styles.summaryLabel}>CLIENTES EN MORA</Text>
            <Text style={styles.summaryValue}>{overdueLoans.length}</Text>
          </View>
          <View style={styles.alertIconBox}>
            <AlertTriangle size={32} color={colors.danger} />
          </View>
        </LinearGradient>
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
              <Text style={styles.emptyText}>🎉 No hay pagos retrasados</Text>
              <Text style={styles.emptySubText}>Tu cartera está al día</Text>
            </View>
          )}
        />
      )}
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
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 15 : 20,
    paddingBottom: 20,
  },
  headerTitle: { fontSize: 24, fontWeight: "900", color: colors.text, letterSpacing: -1 },
  summaryBox: { marginHorizontal: 20, marginBottom: 25, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: colors.danger + "30" },
  summaryGradient: { padding: 25, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryLabel: { color: colors.subtext, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  summaryValue: { color: colors.text, fontSize: 36, fontWeight: "900", marginTop: 4 },
  alertIconBox: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.danger + "15", justifyContent: "center", alignItems: "center" },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  overdueCard: { backgroundColor: colors.card, borderRadius: 24, marginBottom: 12, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  cardContent: { padding: 15 },
  topSection: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
  clientInfo: { flexDirection: "row", alignItems: "center", flex: 1 },
  avatarBox: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primary + "10", justifyContent: "center", alignItems: "center", marginRight: 10 },
  clientName: { color: colors.text, fontSize: 16, fontWeight: "800", flex: 1 },
  cornerDates: { alignItems: "flex-end", gap: 4 },
  dateLabelBadge: { backgroundColor: colors.border + "40", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  dateLabelText: { color: colors.subtext, fontSize: 8, fontWeight: "900" },
  
  mainInfoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 15 },
  balanceLabel: { color: colors.subtext, fontSize: 9, fontWeight: "800", letterSpacing: 0.5, marginBottom: 1 },
  balanceValue: { color: colors.text, fontSize: 20, fontWeight: "900" },
  moraBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.warning + "10", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  moraText: { color: colors.warning, fontSize: 9, fontWeight: "900" },
  
  actionRow: { flexDirection: "row", gap: 8, alignItems: "center", borderTopWidth: 1, borderTopColor: colors.border + "50", paddingTop: 12 },
  miniActionBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.border + "50", justifyContent: "center", alignItems: "center" },
  payMainBtn: { flex: 1, height: 40, borderRadius: 12, backgroundColor: colors.primary, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 },
  payBtnText: { color: colors.onPrimary, fontSize: 12, fontWeight: "900" },
  emptyContainer: { alignItems: "center", marginTop: 100 },
  emptyText: { color: colors.text, fontSize: 18, fontWeight: "800", marginBottom: 5 },
  emptySubText: { color: colors.subtext, fontSize: 14 },
});
