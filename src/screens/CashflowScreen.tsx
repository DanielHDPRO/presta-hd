import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  TextInput,
  Modal,
  ScrollView,
  Platform,
  StatusBar,
} from "react-native";
import {
  ArrowUpCircle,
  ArrowDownCircle,
  Plus,
  DollarSign,
  X,
  TrendingUp,
  TrendingDown,
  Menu,
  Search,
  Trash2,
} from "lucide-react-native";
import { ScreenHeader } from "../components/ScreenHeader";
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
  setDoc,
  deleteDoc,
} from "@react-native-firebase/firestore";

export const CashflowScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [type, setType] = useState<"ingreso" | "egreso">("egreso");
  const [category, setCategory] = useState("otros");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  const today = new Date().toISOString().split("T")[0];

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";

    const q = isCollector
      ? query(
          collection(db, "cashflow"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(collection(db, "cashflow"), where("ownerId", "==", targetUid));

    const unsubscribe = onSnapshot(q, (snap) => {
      const all = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      const todayTrans = all.filter((t: any) => t.date.split("T")[0] === today);
      setTransactions(
        todayTrans.sort((a: any, b: any) => b.date.localeCompare(a.date)),
      );
    });

    return () => unsubscribe();
  }, [profile?.ownerId]);

  const totalIncome = transactions
    .filter((t) => t.type === "ingreso")
    .reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === "egreso")
    .reduce((acc, t) => acc + t.amount, 0);
  const balance = totalIncome - totalExpense;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: "PEN",
    }).format(val);
  };

  const handleSubmit = async () => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      showAlert({ title: "Error", message: "Monto inválido", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const id = Math.random().toString(36).substring(7);
      const data = {
        id,
        type,
        category,
        amount: numAmount,
        description,
        date: new Date().toISOString(),
        ownerId: profile?.ownerId || auth.currentUser?.uid,
        createdBy: auth.currentUser?.uid,
        createdAt: new Date().toISOString(),
      };

      // 3. Initiate Write (Don't await fully to improve perceived speed)
      const writePromise = setDoc(doc(db, "cashflow", id), data);
      
      // 4. Close and reset immediately
      setIsModalOpen(false);
      resetForm();
      
      // Optional: await the promise in background or just let it finish
      await writePromise;
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setType("egreso");
    setDescription("");
  };

  const handleDeleteTransaction = (transaction: any) => {
    showAlert({
      title: "Eliminar Movimiento",
      message: "¿Estás seguro de que deseas eliminar este registro de caja?",
      type: "warning",
      buttons: [
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteDoc(doc(db, "cashflow", transaction.id));
            } catch (error: any) {
              showAlert({ title: "Error", message: error.message, type: "error" });
            }
          },
        },
        { text: "Cancelar", style: "cancel" },
      ],
    });
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.transactionCard}>
      <View
        style={[
          styles.iconContainer,
          item.type === "ingreso" ? styles.incomeIcon : styles.expenseIcon,
        ]}
      >
        {item.type === "ingreso" ? (
          <TrendingUp size={20} color={colors.primary} />
        ) : (
          <TrendingDown size={20} color={colors.danger} />
        )}
      </View>
      <View style={styles.transactionInfo}>
        <View style={styles.solidPillRow}>
          <View style={[styles.solidPill, { backgroundColor: item.type === "ingreso" ? colors.primary + "15" : colors.danger + "15", borderColor: item.type === "ingreso" ? colors.primary : colors.danger }]}>
            <Text style={[styles.solidPillText, { color: item.type === "ingreso" ? colors.primary : colors.danger }]}>{item.category.toUpperCase()}</Text>
          </View>
          <View style={styles.solidPill}>
            <Text style={styles.solidPillText}>{item.date ? item.date.split("T")[0] : "Hoy"}</Text>
          </View>
        </View>
        <Text style={styles.descText} numberOfLines={1}>
          {item.description || "Sin descripción"}
        </Text>
      </View>
      <Text
        style={[
          styles.amountText,
          item.type === "ingreso" ? styles.incomeText : styles.expenseText,
        ]}
      >
        {item.type === "ingreso" ? "+" : "-"}
        {formatCurrency(item.amount)}
      </Text>
      <TouchableOpacity 
        style={{ marginLeft: 15, padding: 5 }} 
        onPress={() => handleDeleteTransaction(item)}
      >
        <Trash2 size={16} color="#484f58" />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />

      <ScreenHeader 
        title="Caja del Día" 
        navigation={navigation}
        rightElement={
          <TouchableOpacity
            style={styles.headerAddBtn}
            onPress={() => setIsModalOpen(true)}
          >
            <Plus size={24} color={colors.primary} />
          </TouchableOpacity>
        }
      />

      <View style={styles.summaryContainer}>
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Saldo Actual</Text>
          <Text style={styles.balanceValue}>{formatCurrency(balance)}</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statBox, { borderLeftColor: colors.primary }]}>
            <Text style={styles.statLabel}>Ingresos</Text>
            <Text style={[styles.statValue, { color: colors.primary }]}>
              {formatCurrency(totalIncome)}
            </Text>
          </View>
          <View style={[styles.statBox, { borderLeftColor: colors.danger }]}>
            <Text style={styles.statLabel}>Egresos</Text>
            <Text style={[styles.statValue, { color: colors.danger }]}>
              {formatCurrency(totalExpense)}
            </Text>
          </View>
        </View>
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <DollarSign size={48} color={colors.border} />
            <Text style={styles.emptyText}>No hay movimientos hoy</Text>
          </View>
        )}
      />

      <Modal visible={isModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nuevo Movimiento</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.typeSelector}>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === "ingreso" && styles.typeButtonActiveIncome,
                  ]}
                  onPress={() => setType("ingreso")}
                >
                  <ArrowUpCircle
                    size={20}
                    color={type === "ingreso" ? "#05070a" : "#8b949e"}
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === "ingreso" && styles.textDark,
                    ]}
                  >
                    Ingreso
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === "egreso" && styles.typeButtonActiveExpense,
                  ]}
                  onPress={() => setType("egreso")}
                >
                  <ArrowDownCircle
                    size={20}
                    color={type === "egreso" ? "#05070a" : "#8b949e"}
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === "egreso" && styles.textDark,
                    ]}
                  >
                    Egreso
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Categoría</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: Gasolina, Comida, etc."
                  placeholderTextColor={colors.placeholder}
                  value={category}
                  onChangeText={setCategory}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Monto</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0.00"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Descripción</Text>
                <TextInput
                  style={[styles.input, { height: 100, textAlignVertical: "top", paddingTop: 15 }]}
                  placeholder="Detalles del movimiento..."
                  placeholderTextColor={colors.placeholder}
                  multiline
                  value={description}
                  onChangeText={setDescription}
                />
              </View>

              <TouchableOpacity
                style={[
                  styles.submitButton,
                  type === "ingreso" ? styles.bgIncome : styles.bgExpense,
                ]}
                onPress={handleSubmit}
                disabled={loading}
              >
                <Text style={styles.submitButtonText}>
                  {loading ? "Guardando..." : "Registrar Movimiento"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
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
  headerAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary + "15",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -1,
  },
  headerIcons: { flexDirection: "row", alignItems: "center", gap: 15 },
  addButton: {
    backgroundColor: colors.primary,
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },

  summaryContainer: { paddingHorizontal: 20, marginBottom: 20 },
  balanceCard: {
    backgroundColor: colors.card,
    padding: 24,
    borderRadius: 28,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  balanceLabel: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  balanceValue: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "900",
    marginTop: 4,
    letterSpacing: -1,
  },
  statsRow: { flexDirection: "row", gap: 12 },
  statBox: {
    flex: 1,
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 22,
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: {
    color: colors.subtext,
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  statValue: { fontSize: 18, fontWeight: "900", marginTop: 2 },

  listContent: { paddingHorizontal: 20, paddingBottom: 20 },
  transactionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    padding: 18,
    borderRadius: 24,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
  },
  incomeIcon: { backgroundColor: colors.primary + "15" },
  expenseIcon: { backgroundColor: "#ef444415" },
  transactionInfo: { flex: 1 },
  solidPillRow: { flexDirection: "row", gap: 6, marginBottom: 6 },
  solidPill: { 
    paddingHorizontal: 8, 
    paddingVertical: 3, 
    borderRadius: 8, 
    backgroundColor: colors.background, 
    borderWidth: 1, 
    borderColor: colors.border,
    alignSelf: 'flex-start'
  },
  solidPillText: { fontSize: 9, fontWeight: "900", color: colors.subtext },
  descText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  amountText: { fontSize: 18, fontWeight: "900" },
  incomeText: { color: colors.primary },
  expenseText: { color: colors.danger },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    minHeight: "80%",
    padding: 25,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },
  modalTitle: { color: colors.text, fontSize: 24, fontWeight: "900", letterSpacing: -1 },
  typeSelector: { flexDirection: "row", gap: 12, marginBottom: 25 },
  typeButton: {
    flex: 1,
    flexDirection: "row",
    height: 55,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeButtonActiveIncome: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeButtonActiveExpense: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  typeButtonText: { color: colors.subtext, fontWeight: "800" },
  textDark: { color: colors.background },
  inputGroup: { marginBottom: 20 },
  inputLabel: {
    color: colors.subtext,
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 8,
    marginLeft: 4,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 18,
    height: 58,
    paddingHorizontal: 18,
    color: colors.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  submitButton: {
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    marginBottom: 40,
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  submitButtonText: { color: colors.background, fontSize: 18, fontWeight: "900" },
  bgIncome: { backgroundColor: colors.primary },
  bgExpense: { backgroundColor: colors.danger },

  emptyContainer: { alignItems: "center", marginTop: 100 },
  emptyText: {
    color: colors.subtext,
    marginTop: 10,
    fontSize: 16,
    fontWeight: "500",
  },
});
