import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Platform,
  StatusBar,
} from "react-native";
import {
  History,
  Calendar,
  Trash2,
  Menu,
  Bell,
  Filter,
  FileText,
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
  doc,
  deleteDoc,
  getDoc,
  setDoc,
} from "@react-native-firebase/firestore";

export const PaymentHistoryScreen = ({ navigation, route }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [payments, setPayments] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const targetClientId = route?.params?.clientId;

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";
    
    // Listen to Clients for names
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

    return () => unsubClients();
  }, [profile?.ownerId]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";
    setLoading(true);

    // Listen to Payments
    const q = isCollector
      ? query(
          collection(db, "payments"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(collection(db, "payments"), where("ownerId", "==", targetUid));
    
    const unsubscribe = onSnapshot(q, (snap) => {
      const firestorePayments = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      let filtered = firestorePayments;
      if (targetClientId) {
        filtered = firestorePayments.filter((p: any) => p.clientId === targetClientId);
      }

      setPayments(
        filtered.sort((a: any, b: any) => {
          const dateA = a.createdAt || a.date || "";
          const dateB = b.createdAt || b.date || "";
          return dateB.localeCompare(dateA);
        }),
      );
      setLoading(false);
    }, (error) => {
      console.error("Error loading payments:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [targetClientId, profile?.ownerId]);

  const handleDeletePayment = (payment: any) => {
    showAlert({
      title: "Anular Pago",
      message: "¿Estás seguro de que deseas anular este abono? El saldo del préstamo se verá afectado.",
      type: "warning",
      buttons: [
        {
          text: "Anular",
          style: "destructive",
          onPress: async () => {
            try {
              const loanRef = doc(db, "loans", payment.loanId);
              const loanSnap = await getDoc(loanRef);
              if (loanSnap.exists()) {
                const loanData = loanSnap.data();
                await setDoc(loanRef, {
                  ...loanData,
                  balance: loanData.balance + payment.amount,
                  status: "active",
                });
              }
              await deleteDoc(doc(db, "payments", payment.id));
              showAlert({ title: "Éxito", message: "Pago anulado correctamente", type: "success" });
            } catch (error: any) {
              showAlert({ title: "Error", message: error.message, type: "error" });
            }
          },
        },
        { text: "Cancelar", style: "cancel" },
      ],
    });
  };

  const formatCurrency = (val: number) => {
    const num = Number(val) || 0;
    const formatted = num.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, "$&,");
    return `S/ ${formatted}`;
  };

    const renderPaymentItem = ({ item }: { item: any }) => {
    // FORCED STANDARDIZATION: Trim IDs to ensure perfect matching
    const paymentClientId = String(item.clientId || "").trim();
    const client = clients.find((c) => String(c.id).trim() === paymentClientId);
    
    // SAFE DATE FORMATTING
    let dateStr = "S/F";
    let timeStr = "--:--";
    try {
      const d = item.createdAt ? new Date(item.createdAt) : (item.date ? new Date(item.date) : new Date());
      if (!isNaN(d.getTime())) {
        // Use local formatting to avoid UTC shifts
        dateStr = d.toLocaleDateString('es-PE', { year: 'numeric', month: '2-digit', day: '2-digit' });
        timeStr = d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: true });
      }
    } catch (e) {
      console.log("Error formatting date", e);
    }

    const handleViewReceipt = async () => {
      try {
        const loanSnap = await getDoc(doc(db, "loans", item.loanId));
        if (loanSnap.exists()) {
          const loanData = loanSnap.data();
          navigation.navigate("Receipt", {
            loan: { 
              id: item.loanId, 
              ...loanData,
              remainingBalance: loanData.balance 
            },
            paymentInfo: {
              amount: item.amount,
              date: new Date(item.createdAt).toLocaleDateString(),
              method: item.method || "Efectivo",
            }
          });
        } else {
          showAlert({ title: "Error", message: "No se encontró el préstamo asociado a este pago.", type: "error" });
        }
      } catch (error: any) {
        showAlert({ title: "Error", message: "No se pudo cargar el recibo: " + error.message, type: "error" });
      }
    };

    return (
      <View style={styles.paymentCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconBox, { overflow: 'hidden' }]}>
            {client?.photoURL ? (
              <Image source={{ uri: client.photoURL }} style={{ width: '100%', height: '100%' }} />
            ) : (
              <History size={20} color={colors.primary} />
            )}
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.clientName}>
              {client?.name || item.clientName || "Cliente"}
            </Text>
            <View style={styles.dateRow}>
              <Calendar size={12} color={colors.subtext} />
              <Text style={styles.dateText}>
                {dateStr} • {timeStr}
              </Text>
            </View>
          </View>
          <View style={styles.amountBox}>
            <Text style={styles.amountText}>{formatCurrency(item.amount)}</Text>
            <View style={styles.actionRow}>
              <TouchableOpacity onPress={handleViewReceipt} style={styles.actionIcon}>
                <FileText size={18} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDeletePayment(item)} style={[styles.actionIcon, { borderColor: colors.danger + '40' }]}>
                <Trash2 size={18} color={colors.danger} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const selectedClient = clients.find(c => String(c.id).trim() === String(targetClientId || "").trim());

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        {targetClientId ? (
          <TouchableOpacity onPress={() => navigation.setParams({ clientId: undefined })} style={styles.menuBtn}>
            <Filter size={22} color={colors.primary} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => navigation.openDrawer()} style={styles.menuBtn}>
            <Menu size={22} color={colors.text} />
          </TouchableOpacity>
        )}
        <Text style={styles.headerTitle}>
          {targetClientId ? `Pagos de ${selectedClient?.name || "..."}` : "Historial"}
        </Text>
        <View style={styles.headerIcons}>
          {targetClientId && (
            <TouchableOpacity onPress={() => navigation.setParams({ clientId: undefined })} style={styles.filterActiveBtn}>
              <Filter size={14} color={colors.primary} />
              <Text style={styles.filterActiveBtnText}>VER TODO</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={payments}
          keyExtractor={(item) => item.id}
          renderItem={renderPaymentItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <History size={52} color={colors.border} />
              <Text style={styles.emptyText}>Sin abonos registrados</Text>
              <Text style={styles.emptySubText}>Los pagos recibidos aparecerán aquí automáticamente.</Text>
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
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 20,
    paddingBottom: 20,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -1,
  },
  headerIcons: { flexDirection: "row", gap: 12 },
  filterActiveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.primaryDim,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  filterActiveBtnText: { color: colors.primary, fontWeight: "900", fontSize: 12, letterSpacing: 0.5 },

  listContent: { padding: 16, paddingBottom: 100 },

  paymentCard: {
    backgroundColor: colors.card,
    padding: 18,
    borderRadius: 28,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.primaryDim,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
    borderWidth: 1.5,
    borderColor: colors.borderGlow,
  },
  infoBox: { flex: 1 },
  clientName: { color: colors.text, fontSize: 16, fontWeight: "900", letterSpacing: -0.3 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 5 },
  dateText: { color: colors.subtext, fontSize: 12, fontWeight: "700" },

  amountBox: { alignItems: "flex-end" },
  amountText: {
    color: colors.success,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },

  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyContainer: {
    alignItems: "center",
    marginTop: 100,
    paddingHorizontal: 40,
  },
  emptyText: {
    color: colors.text,
    marginTop: 16,
    fontSize: 18,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: -0.5,
  },
  emptySubText: {
    color: colors.subtext,
    marginTop: 8,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
});

