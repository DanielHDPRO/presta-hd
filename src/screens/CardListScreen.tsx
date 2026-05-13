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
  Image,
  Platform,
  Linking,
} from "react-native";
import {
  Menu,
  Search,
  Calendar,
  Phone,
  MessageCircle,
  FileText,
  MoreVertical,
  Wifi,
  WifiOff,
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
import Animated, { FadeInRight, LinearTransition } from "react-native-reanimated";
import { formatShortDate } from "../utils/dateUtils";
import { LoanService } from "../services/LoanService";
import { localDb } from "../services/localDb";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScreenHeader } from "../components/ScreenHeader";
import { PremiumLabel } from "../components/PremiumLabel";

export const CardListScreen = ({ navigation }: any) => {
  const { profile } = useAuth();
  const { theme, colors } = useTheme();
  const { showAlert } = useAlert();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const [loans, setLoans] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);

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
    const loadLocalData = async () => {
      const uid = auth.currentUser?.uid;
      const tUid = profile?.ownerId || uid;
      if (!tUid) return;
      
      const cachedLoans = await localDb.getAll("loans_cache_" + tUid);
      const cachedClients = await localDb.getAll("clients_cache_" + tUid);
      if (cachedLoans.length > 0) setLoans(cachedLoans);
      if (cachedClients.length > 0) setClients(cachedClients);
      if (cachedLoans.length > 0) setLoading(false);
    };
    loadLocalData();

    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";

    const qClients = isCollector
      ? query(collection(db, "clients"), where("ownerId", "==", targetUid), where("createdBy", "==", uid))
      : query(collection(db, "clients"), where("ownerId", "==", targetUid));

    const unsubClients = onSnapshot(qClients, async (snap) => {
      const cData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setClients(cData);
      await localDb.saveFullCollection("clients_cache_" + targetUid, cData);
    });

    const qLoans = isCollector
      ? query(collection(db, "loans"), where("ownerId", "==", targetUid), where("createdBy", "==", uid))
      : query(collection(db, "loans"), where("ownerId", "==", targetUid));

    const unsubLoans = onSnapshot(qLoans, async (snap) => {
      const rawData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const dedupedData = LoanService.getDeduplicatedLoans(rawData);
      setLoans(dedupedData);
      await localDb.saveFullCollection("loans_cache_" + targetUid, dedupedData);
      setLoading(false);
    }, (error) => {
       console.error("Firestore Error:", error);
       setLoading(false);
    });

    return () => {
      unsubClients();
      unsubLoans();
    };
  }, [profile?.ownerId]);

  const handleSyncLocal = async () => {
    try {
      setLoading(true);
      const uid = auth.currentUser?.uid;
      const targetUid = profile?.ownerId || uid;
      
      // Force refresh logic or repair
      showAlert({ title: "Sincronización Nativa", message: "Los datos se han guardado localmente para acceso rápido.", type: "success" });
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsApp = (item: any) => {
    const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
    const client = clients.find(c => String(c.id).trim() === String(item.clientId).trim());
    const rawPhone = item.clientPhone || item.phone || (client ? client.phone : undefined);
    
    if (!rawPhone || rawPhone.trim() === "") {
      showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono registrado", type: "info" });
      return;
    }
    
    const cleanPhone = normalizePhoneForWhatsApp(rawPhone);
    const message = `Hola ${item.clientName}, te escribo de PrestaHD Pro.`;
    Linking.openURL(`whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`).catch(() => {
      Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`);
    });
  };

  const handleViewReceipt = (item: any) => {
    const { LoanService } = require("../services/LoanService");
    const stats = LoanService.calculateLoanStats(item);
    
    navigation.navigate("Receipt", { 
      loan: { 
        ...item, 
        id: item.id,
        remainingBalance: stats.remainingBalance,
        paidInstallments: stats.paidCount,
        totalInstallments: item.schedule?.length || item.installments || 24
      }, 
      paymentInfo: {
        amount: stats.amountPaid,
        date: new Date().toISOString(),
        method: "RESUMEN",
        installmentNum: stats.paidCount
      },
      type: "payment_summary" 
    });
  };


  const filteredLoans = loans
    .map(l => {
      const client = clients.find(c => 
        (c.id && l.clientId && String(c.id).trim() === String(l.clientId).trim()) ||
        (c.name && l.clientName && String(c.name).trim().toLowerCase() === String(l.clientName).trim().toLowerCase())
      );
      const p = l.clientPhone || l.phone || (client ? client.phone : undefined);
      const stats = LoanService.calculateLoanStats(l);
      return { ...l, displayPhone: p, photoURL: client?.photoURL, isPaidToday: stats.isPaidToday, isOverdue: stats.isOverdue, balance: stats.remainingBalance };
    })
    .filter((l) => {
      // Show only non-paid and non-cancelled loans
      if (l.status === "paid" || l.status === "cancelled") return false;
      
      // Robust filtering: Loan MUST belong to an existing client (in our list)
      const clientExists = clients.some(c => String(c.id).trim() === String(l.clientId).trim());
      if (!clientExists) return false;
      
      return (l.clientName || "").toLowerCase().includes((search || "").toLowerCase());
    });

  const renderItem = ({ item, index }: any) => {
    const initial = item.clientName ? item.clientName[0].toUpperCase() : "?";
    const statusColor = item.isPaidToday ? "#4ade80" : item.isOverdue ? colors.danger : "#00e5ff";
    const statusLabel = item.isPaidToday ? "AL DIA" : item.isOverdue ? "ATRASO" : "PENDIENTE";
    const actionLabel = "VER CALENDARIO";

    return (
      <Animated.View entering={FadeInRight.delay(index * 100)} layout={LinearTransition}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.avatarBox, { overflow: 'hidden' }]}>
              {item.photoURL ? (
                <Image source={{ uri: item.photoURL }} style={{ width: '100%', height: '100%' }} />
              ) : (
                <Text style={[styles.avatarText, { color: statusColor }]}>{initial}</Text>
              )}
            </View>
 
            <View style={styles.mainContent}>
              <View style={styles.topRow}>
                <Text style={styles.clientName} numberOfLines={1}>{item.clientName}</Text>
                <View style={styles.amountBox}>
                  <Text style={styles.originalAmountLabel}>PRÉSTAMO</Text>
                  <Text style={styles.amountValue}>{item.currency || "S/"} {(Number(item.totalAmount) || 0).toFixed(2)}</Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <PremiumLabel 
                  text={item.displayPhone || "S/N"} 
                  icon={Phone} 
                  color={colors.success} 
                />
                <PremiumLabel 
                  text={formatShortDate(item.startDate)} 
                  icon={Calendar} 
                  color={colors.primary} 
                />
                <PremiumLabel 
                  text={`REC.: S/ ${((Number(item.totalAmount) || 0) - (Number(item.balance) || 0)).toFixed(0)}`} 
                  color="#4ade80" 
                />
                <PremiumLabel 
                  text={`${statusLabel} · ${(Number(item.balance) || 0).toFixed(0)}`} 
                  color={statusColor} 
                />
              </View>
            </View>
          </View>

          <View style={styles.cardFooter}>
            <TouchableOpacity 
              style={[styles.manageBtn, { borderColor: colors.primary, backgroundColor: colors.primary + "10" }]}
              onPress={() => {
                navigation.navigate("LoanCalendar", { loanId: item.id });
              }}
            >
              <Text style={[styles.manageBtnText, { color: colors.primary }]}>{actionLabel}</Text>
            </TouchableOpacity>

            <View style={styles.footerActions}>
              <TouchableOpacity style={styles.miniActionBtn} onPress={() => navigation.navigate("LoanCalendar", { loanId: item.id })}>
                <Calendar size={16} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniActionBtn} onPress={() => handleWhatsApp(item)}>
                <MessageCircle size={16} color="#4ade80" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniActionBtn} onPress={() => handleViewReceipt(item)}>
                <FileText size={16} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
      
      <ScreenHeader 
        title="Control de Tarjetas" 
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
  syncBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.cardElevated, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: colors.border },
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
  card: { backgroundColor: colors.card, borderRadius: 24, marginBottom: 12, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  avatarBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.background, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: colors.border },
  avatarText: { fontSize: 18, fontWeight: "900" },
  mainContent: { flex: 1 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 },
  clientName: { fontSize: 16, fontWeight: "900", color: colors.text, flex: 1, marginRight: 8 },
  amountBox: { alignItems: "flex-end" },
  originalAmountLabel: { fontSize: 8, fontWeight: "900", color: colors.subtext, letterSpacing: 0.5 },
  amountValue: { fontSize: 16, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  metaRow: { flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 4 },
  compactPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8 },
  pillText: { fontSize: 9, fontWeight: "800" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  statusBadgeText: { fontSize: 9, fontWeight: "900" },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: colors.border + "30", paddingTop: 12, marginTop: 12 },
  footerActions: { flexDirection: "row", gap: 8 },
  miniActionBtn: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.background, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: colors.border },
  manageBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1.5 },
  manageBtnText: { fontSize: 11, fontWeight: "900", letterSpacing: 0.5 },
  empty: { alignItems: "center", marginTop: 100, gap: 15 },
  emptyText: { color: colors.subtext, fontSize: 16, fontWeight: "700" },
});
