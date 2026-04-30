import React, { useEffect, useState } from "react";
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
  Linking,
  Platform,
  StatusBar,
  DeviceEventEmitter,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Search,
  DollarSign,
  CheckCircle,
  X,
  Calendar,
  MessageCircle,
  TrendingDown,
  Menu,
  ShieldCheck,
  Bell,
  Camera,
  Image as ImageIcon,
  Banknote,
  QrCode,
  Landmark,
} from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import { ref, uploadBytes, getDownloadURL } from "@react-native-firebase/storage";
import { storage } from "../firebase";
import { Image } from "react-native";
import { db, auth } from "../firebase";
import { addNotification } from "../services/NotificationService";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
} from "@react-native-firebase/firestore";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useAlert } from "../contexts/AlertContext";
import { localDb } from "../services/localDb";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";

export const PaymentsScreen = ({ navigation, route }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [localization, setLocalization] = useState({ currency: "S/.", code: "+51" });

  useEffect(() => {
    const loadLocalization = async () => {
      const saved = await AsyncStorage.getItem("userCountry");
      if (saved) {
        const parsed = JSON.parse(saved);
        setLocalization({ currency: parsed.currency, code: parsed.code });
      }
    };
    loadLocalization();
    const sub = DeviceEventEmitter.addListener("updateLocalization", loadLocalization);
    return () => sub.remove();
  }, []);

  const [loans, setLoans] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [selectedLoan, setSelectedLoan] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("Efectivo");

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
          where("status", "in", ["active", "defaulted"]),
        )
      : query(
          collection(db, "loans"),
          where("ownerId", "==", targetUid),
          where("status", "in", ["active", "defaulted"]),
        );

    const unsubLoans = onSnapshot(qLoans, (snap) => {
      setLoans(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    return () => {
      unsubClients();
      unsubLoans();
    };
  }, [profile?.ownerId]);

  const formatCurrency = (val: number) => {
    return `${localization.currency} ${val.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const filteredLoans = loans
    .map((loan) => {
      const client = clients.find((c) => c.id === loan.clientId);
      return {
        ...loan,
        clientName: loan.clientName || client?.name || "Cargando...",
        clientPhone: client?.phone || loan.clientPhone || "",
      };
    })
    .filter((l: any) => {
      const name = l.clientName || "";
      return name.toLowerCase().includes(search.toLowerCase());
    });

  // Auto-open payment modal if navigated from Dashboard with a preselected loan
  React.useEffect(() => {
    if (route?.params?.selectedLoan) {
      const loan = route.params.selectedLoan;
      setSelectedLoan(loan);
      setPaymentAmount(loan.installmentAmount?.toFixed(2) || "");
      // Clear the param so it doesn't reopen on re-focus
      navigation.setParams({ selectedLoan: undefined });
    }
  }, [route?.params?.selectedLoan]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      showAlert({ title: "Permiso denegado", message: "Necesitamos acceso a la cámara", type: "warning" });
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.5,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const uploadImage = async (uri: string, paymentId: string) => {
    const response = await fetch(uri);
    const blob = await response.blob();
    const storageRef = ref(storage, `payments/${paymentId}.jpg`);
    await uploadBytes(storageRef, blob);
    return await getDownloadURL(storageRef);
  };

  const handlePayment = async () => {
    if (!selectedLoan || !paymentAmount) return;
    const parsedAmount = parseFloat(paymentAmount);
    const uid = auth.currentUser?.uid || "";
    const today = new Date().toLocaleDateString('en-CA');
    
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      showAlert({ title: "Error", message: "Monto inválido", type: "error" });
      return;
    }
    
    if (parsedAmount > selectedLoan.balance) {
      showAlert({ title: "Error", message: "El monto supera el saldo pendiente", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const ownerId = profile?.ownerId || uid;
      const paymentId = Math.random().toString(36).substring(7);
      const currentBalance = Number(selectedLoan.balance) || 0;
      const newBalance = Math.max(0, currentBalance - parsedAmount);

      // 1. Record Payment
      let photoUrl = null;
      if (selectedImage) {
        setIsUploading(true);
        photoUrl = await uploadImage(selectedImage, paymentId);
      }

      const paymentData = {
        id: paymentId,
        amount: parsedAmount,
        loanId: selectedLoan.id,
        clientId: selectedLoan.clientId,
        clientName: selectedLoan.clientName,
        date: today,
        method: paymentMethod,
        ownerId: ownerId,
        createdBy: uid,
        createdAt: new Date().toISOString(),
        voucherUrl: photoUrl,
      };
      // 2. Update Loan Schedule automatically
      let newSchedule = [...(selectedLoan.schedule || [])];
      
      // If schedule is missing, generate it first
      if (newSchedule.length === 0) {
        const totalInst = parseInt(selectedLoan.installments) || 24;
        for (let i = 1; i <= totalInst; i++) {
          newSchedule.push({ day: i, status: "pending" });
        }
      }

      // Calculate how many full installments this payment covers
      const instAmount = selectedLoan.installmentAmount || 1;
      const installmentsToMark = Math.round(parsedAmount / instAmount);
      
      let marked = 0;
      for (let i = 0; i < newSchedule.length && marked < installmentsToMark; i++) {
        if (newSchedule[i].status === "pending" || newSchedule[i].status === "overdue") {
          newSchedule[i].status = "paid";
          marked++;
        }
      }

      const updatedLoan = {
        ...selectedLoan,
        balance: newBalance,
        status: newBalance <= 0 ? "paid" : selectedLoan.status,
        schedule: newSchedule,
      };

      // 3. Execute Writes in Parallel
      await Promise.all([
        setDoc(doc(db, "payments", paymentId), paymentData),
        setDoc(doc(db, "loans", selectedLoan.id), updatedLoan)
      ]);
      
      // 4. Trigger Notification in background (don't block UI)
      addNotification(
        uid,
        "Pago Recibido",
        `Abono de ${localization.currency} ${parsedAmount.toFixed(2)} por ${selectedLoan.clientName}`,
        "payment"
      ).catch(err => console.log("Silent notification error:", err));

      // 5. Navigate to Receipt Screen IMMEDIATELY
      navigation.navigate("Receipt", {
        loan: {
          ...selectedLoan,
          remainingBalance: newBalance,
          paidInstallments: newSchedule.filter(s => s.status === "paid").length,
          totalInstallments: newSchedule.length,
        },
        paymentInfo: {
          amount: parsedAmount,
          date: today,
          method: paymentMethod,
        },
      });

      setSelectedLoan(null);
      setPaymentAmount("");
      setSelectedImage(null);
      setIsUploading(false);
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setLoading(false);
    }

  };

  const renderLoanItem = ({ item, index }: { item: any, index: number }) => (
    <Animated.View
      entering={FadeInDown.delay(index * 50).duration(400)}
      layout={LinearTransition.springify()}
    >
      <TouchableOpacity
        style={styles.loanCard}
        onPress={() => {
          setSelectedLoan(item);
          setPaymentAmount(item.installmentAmount.toString());
        }}
      >
        <View style={styles.cardHeader}>
          <View style={styles.clientAvatar}>
            <Text style={styles.avatarText}>{item.clientName[0]}</Text>
          </View>
          <View style={styles.clientInfo}>
            <Text style={styles.clientName}>{item.clientName}</Text>
            <Text style={styles.balanceText}>
              Saldo: {formatCurrency(item.balance)}
            </Text>
          </View>
          <View style={styles.installmentBadge}>
            <Text style={styles.installmentLabel}>Cuota</Text>
            <Text style={styles.installmentValue}>
              {formatCurrency(item.installmentAmount)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()}>
          <Menu size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cobros</Text>
        <View style={styles.headerIcons}>
          <TouchableOpacity
            onPress={() => {}}
          >
            <Search size={24} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {}}
          >
            <Bell size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Search size={20} color={colors.subtext} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar cliente para cobrar..."
          placeholderTextColor={colors.placeholder}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <FlatList
        data={filteredLoans}
        keyExtractor={(item) => item.id}
        renderItem={renderLoanItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <CheckCircle size={48} color="#30363d" />
            <Text style={styles.emptyText}>No hay cobros pendientes</Text>
          </View>
        )}
      />

      <Modal visible={!!selectedLoan} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.dragIndicator} />
              <View style={styles.modalHeaderInner}>
                <Text style={styles.modalTitle}>Registrar Abono</Text>
                <TouchableOpacity onPress={() => setSelectedLoan(null)} style={styles.closeBtn}>
                  <X size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {selectedLoan && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryLabel}>Cliente</Text>
                  <Text style={styles.summaryValue}>
                    {selectedLoan.clientName}
                  </Text>

                  <View style={styles.summaryDivider} />

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryRowLabel}>Saldo Actual</Text>
                    <Text style={styles.summaryRowValue}>
                      {formatCurrency(selectedLoan.balance)}
                    </Text>
                  </View>
                </View>

                <View style={styles.inputSection}>
                  <Text style={styles.inputLabel}>Monto a Cobrar</Text>
                  <View style={styles.amountInputGroup}>
                    <Text style={{ fontSize: 24, fontWeight: "900", color: colors.primary, marginRight: 10 }}>{localization.currency}</Text>
                    <TextInput
                      style={styles.amountInput}
                      keyboardType="numeric"
                      value={paymentAmount}
                      onChangeText={setPaymentAmount}
                      autoFocus
                    />
                  </View>
                </View>

                <View style={styles.photoSection}>
                  <Text style={styles.inputLabel}>Evidencia del Pago (Opcional)</Text>
                  {selectedImage ? (
                    <View style={styles.imagePreviewContainer}>
                      <Image source={{ uri: selectedImage }} style={styles.imagePreview} />
                      <TouchableOpacity style={styles.removeImageBtn} onPress={() => setSelectedImage(null)}>
                        <X size={16} color={colors.text} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity style={styles.cameraBtn} onPress={pickImage}>
                      <Camera size={24} color={colors.accent} />
                      <Text style={styles.cameraBtnText}>Tomar Foto del Comprobante</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <View style={{ marginBottom: 25 }}>
                  <Text style={{ color: colors.subtext, fontSize: 13, fontWeight: "700", marginBottom: 12 }}>Método de Pago</Text>
                  <View style={styles.methodContainer}>
                    <TouchableOpacity 
                      style={[styles.methodBtn, paymentMethod === "Efectivo" && styles.methodBtnActive, paymentMethod === "Efectivo" && { borderColor: "#00c288", backgroundColor: "#00c28815" }]} 
                      onPress={() => setPaymentMethod("Efectivo")}
                    >
                      <Banknote size={24} color={paymentMethod === "Efectivo" ? "#00c288" : colors.subtext} style={{ marginBottom: 6 }} />
                      <Text style={[styles.methodText, paymentMethod === "Efectivo" && { color: "#00c288" }]}>Efectivo</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.methodBtn, paymentMethod === "Yape" && styles.methodBtnActive, paymentMethod === "Yape" && { borderColor: "#742284", backgroundColor: "#74228415" }]} 
                      onPress={() => setPaymentMethod("Yape")}
                    >
                      <QrCode size={24} color={paymentMethod === "Yape" ? "#742284" : colors.subtext} style={{ marginBottom: 6 }} />
                      <Text style={[styles.methodText, paymentMethod === "Yape" && { color: "#742284" }]}>Yape</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.methodBtn, paymentMethod === "Interbank" && styles.methodBtnActive, paymentMethod === "Interbank" && { borderColor: "#008E3B", backgroundColor: "#008E3B15" }]} 
                      onPress={() => setPaymentMethod("Interbank")}
                    >
                      <Landmark size={24} color={paymentMethod === "Interbank" ? "#008E3B" : colors.subtext} style={{ marginBottom: 6 }} />
                      <Text style={[styles.methodText, paymentMethod === "Interbank" && { color: "#008E3B" }]}>Interbank</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.payButton}
                  onPress={handlePayment}
                  disabled={loading}
                >
                  <Text style={styles.payButtonText}>
                    {loading ? "Procesando..." : "Confirmar Cobro"}
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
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
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 15 : 20,
    paddingBottom: 20,
    backgroundColor: colors.background,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -1,
  },
  headerIcons: { flexDirection: "row", gap: 15 },
  title: { fontSize: 28, fontWeight: "900", color: colors.text },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    marginHorizontal: 20,
    paddingHorizontal: 15,
    borderRadius: 20,
    height: 55,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, color: colors.text, fontSize: 16 },
  listContent: { paddingHorizontal: 20, paddingBottom: 20 },
  loanCard: {
    backgroundColor: colors.card,
    padding: 18,
    borderRadius: 24,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  clientAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primary + "15",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
  },
  avatarText: { color: colors.primary, fontSize: 20, fontWeight: "900" },
  clientInfo: { flex: 1 },
  clientName: { color: colors.text, fontSize: 16, fontWeight: "800" },
  balanceText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 2,
  },
  installmentBadge: { alignItems: "flex-end" },
  installmentLabel: { color: colors.subtext, fontSize: 10, fontWeight: "800" },
  installmentValue: { color: colors.primary, fontSize: 18, fontWeight: "900" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    minHeight: "60%",
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 0,
  },
  dragIndicator: {
    width: 40,
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 5,
    alignSelf: "center",
    marginTop: -10,
    marginBottom: 15,
  },
  modalHeaderInner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: "900" },
  modalBody: { flex: 1 },
  summaryCard: {
    backgroundColor: colors.card,
    padding: 20,
    borderRadius: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryLabel: {
    color: colors.subtext,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  summaryValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 4,
  },
  summaryDivider: { height: 1, backgroundColor: colors.border, marginVertical: 15 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryRowLabel: { color: colors.subtext, fontSize: 14, fontWeight: "600" },
  summaryRowValue: { color: colors.text, fontSize: 16, fontWeight: "800" },

  inputSection: { marginBottom: 30 },
  inputLabel: {
    color: colors.subtext,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 10,
    marginLeft: 5,
  },
  amountInputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 20,
    paddingHorizontal: 20,
    height: 80,
    borderWidth: 2,
    borderColor: colors.success,
  },
  amountInput: {
    flex: 1,
    color: colors.text,
    fontSize: 32,
    fontWeight: "900",
    marginLeft: 10,
  },
  payButton: {
    backgroundColor: colors.success,
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
  },
  payButtonText: { color: colors.card, fontSize: 18, fontWeight: "900" },

  emptyContainer: { alignItems: "center", marginTop: 100 },
  emptyText: {
    color: colors.subtext,
    marginTop: 10,
    fontSize: 16,
    fontWeight: "500",
  },
  photoSection: { marginBottom: 25 },
  cameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.success,
    height: 60,
    gap: 10,
  },
  cameraBtnText: { color: colors.success, fontSize: 14, fontWeight: "700" },
  imagePreviewContainer: {
    width: "100%",
    height: 200,
    borderRadius: 20,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: colors.border,
  },
  imagePreview: { width: "100%", height: "100%", resizeMode: "cover" },
  removeImageBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: colors.danger,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    elevation: 5,
  },
  methodContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
  },
  methodBtn: {
    flex: 1,
    height: 75,
    borderRadius: 16,
    backgroundColor: colors.card,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  methodBtnActive: {
    backgroundColor: "#00c28820",
  },
  methodText: {
    color: colors.subtext,
    fontSize: 13,
    fontWeight: "800",
  },
  methodTextActive: {
    color: colors.success,
  },
});
