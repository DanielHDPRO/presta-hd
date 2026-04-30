import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TextInput,
  ActivityIndicator,
  Platform,
} from "react-native";
import {
  Menu,
  Search,
  Calendar,
  ChevronRight,
  User,
} from "lucide-react-native";
import { db, auth } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import {
  collection,
  query,
  where,
  onSnapshot,
} from "@react-native-firebase/firestore";
import Animated, { FadeInRight } from "react-native-reanimated";

export const CardListScreen = ({ navigation }: any) => {
  const { profile } = useAuth();
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const [loans, setLoans] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<any[]>([]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";

    const qClients = isCollector
      ? query(
          collection(db, "clients"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(collection(db, "clients"), where("ownerId", "==", targetUid));

    const unsubClients = onSnapshot(qClients, (snap) => {
      setClients(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const qLoans = isCollector
      ? query(
          collection(db, "loans"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(
          collection(db, "loans"),
          where("ownerId", "==", targetUid),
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

  const filteredLoans = loans
    .filter((l) => {
      // Show only non-paid and non-cancelled loans
      if (l.status === "paid" || l.status === "cancelled") return false;
      
      // Robust filtering: Loan MUST belong to an existing client
      const clientExists = clients.some(c => c.id === l.clientId);
      if (!clientExists) return false;
      
      return l.clientName?.toLowerCase()?.includes(search?.toLowerCase() || "") || false;
    });

  const renderItem = ({ item, index }: { item: any, index: number }) => (
    <Animated.View
      entering={FadeInRight.delay(index * 100)}
      style={styles.card}
    >
      <TouchableOpacity
        style={styles.cardContent}
        onPress={() => navigation.navigate("LoanCalendar", { loanId: item.id })}
      >
        <View style={styles.avatar}>
          <User size={24} color={colors.primary} />
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{item.clientName}</Text>
          <Text style={styles.sub}>{item.installments} cuotas • S/ {item.installmentAmount?.toFixed(2)}</Text>
        </View>
        <View style={styles.iconBox}>
          <Calendar size={20} color={colors.primary} />
          <ChevronRight size={20} color={colors.subtext} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()}>
          <Menu size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Control de Tarjetas</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.searchContainer}>
        <Search size={20} color={colors.subtext} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar cliente..."
          placeholderTextColor={colors.placeholder}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 50 }} />
      ) : (
        <FlatList
          data={filteredLoans}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={() => (
            <View style={styles.empty}>
              <Calendar size={48} color={colors.border} />
              <Text style={styles.emptyText}>No hay préstamos activos</Text>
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
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    marginHorizontal: 20,
    borderRadius: 18,
    paddingHorizontal: 15,
    height: 55,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, color: colors.text, fontSize: 16 },
  list: { paddingHorizontal: 20, paddingBottom: 100 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primary + "15",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  info: { flex: 1 },
  name: { color: colors.text, fontSize: 17, fontWeight: "800" },
  sub: { color: colors.subtext, fontSize: 12, marginTop: 2, fontWeight: "600" },
  iconBox: { flexDirection: "row", alignItems: "center", gap: 5 },
  empty: { alignItems: "center", marginTop: 100, gap: 15 },
  emptyText: { color: colors.subtext, fontSize: 16, fontWeight: "700" },
});
