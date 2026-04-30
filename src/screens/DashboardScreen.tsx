import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  SafeAreaView,
  StatusBar,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  Linking,
  DeviceEventEmitter,
  Image,
} from "react-native";
import {
  Menu,
  ShieldCheck,
  MessageCircle,
  MoreVertical,
  Bell,
  X,
  User,
  Plus,
  Calendar,
  PlusCircle,
  ClipboardList,
  Trash2,
  Star,
  FileText,
  Calculator,
  TrendingUp,
  ShieldCheck as ShieldCheckIcon,
  Siren,
} from "lucide-react-native";
import { useAuth } from "../contexts/AuthContext";
import { db, auth } from "../firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
} from "@react-native-firebase/firestore";
import Animated, { FadeInRight, FadeInUp, LinearTransition } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";

const { width } = Dimensions.get("window");

import { useAlert } from "../contexts/AlertContext";
import { useTheme } from "../contexts/ThemeContext";
import { checkOverdueAndNotify, addNotification } from "../services/NotificationService";

export const DashboardScreen = ({ navigation, route }: any) => {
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
    
    // Check for notifications
    const targetUid = profile?.ownerId || profile?.uid;
    if (targetUid) {
      checkOverdueAndNotify(targetUid);
    }

    const sub = DeviceEventEmitter.addListener("updateLocalization", loadLocalization);
    return () => sub.remove();
  }, [profile?.uid]);

  const formatCurrency = (val: number) => {
    return `${localization.currency} ${val.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);



  // Real stats
  const [totalCollectedToday, setTotalCollectedToday] = useState(0);
  const [totalLentToday, setTotalLentToday] = useState(0);
  const [totalPendingToday, setTotalPendingToday] = useState(0);
  const [totalActiveBalance, setTotalActiveBalance] = useState(0);

  // 3-dot Action Sheet
  const [actionLoan, setActionLoan] = useState<any | null>(null);
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);



  const [clients, setClients] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";
    const today = new Date().toISOString().split("T")[0];

    // 1. Listen to Today's Payments
    const qPayments = isCollector
      ? query(
          collection(db, "payments"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
          where("date", "==", today),
        )
      : query(
          collection(db, "payments"),
          where("ownerId", "==", targetUid),
          where("date", "==", today),
        );

    const unsubPayments = onSnapshot(qPayments, (snap) => {
      const total = snap.docs.reduce((acc, doc) => acc + (doc.data().amount || 0), 0);
      setTotalCollectedToday(total);
    });

    // 2. Listen to Clients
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

    // 3. Listen to Loans
    const qLoans = isCollector
      ? query(
          collection(db, "loans"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(collection(db, "loans"), where("ownerId", "==", targetUid));

    const unsubLoans = onSnapshot(qLoans, (snap) => {
      const allLoans = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setLoans(allLoans);
      
      // Calculate daily issued loans
      const totalIssued = allLoans.filter(l => (l.startDate || "").startsWith(today))
                                  .reduce((acc, l) => acc + (l.amount || 0), 0);
      setTotalLentToday(totalIssued);
      setLoading(false);
    });

    return () => {
      unsubPayments();
      unsubClients();
      unsubLoans();
    };
  }, [profile?.ownerId, profile?.uid]);

  // Compute stats reactively when either loans or clients change
  const { totalExpected, balance, filteredCollections } = React.useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    // Filter active loans and enrich with client name if missing
    const enrichedLoans = loans
      .filter(l => l.status !== "paid" && l.status !== "cancelled")
      .map(l => {
        const client = clients.find(c => c.id === l.clientId);
        return {
          ...l,
          clientName: l.clientName || client?.name || "Cargando...",
          clientPhone: client?.phone || l.clientPhone || "",
        };
      });
    
    // Only count installments due TODAY that are PENDING
    let expectedToday = 0;
    enrichedLoans.forEach(l => {
      const inst = l.schedule?.find((s: any) => s.date === today && s.status === "pending");
      if (inst) {
        expectedToday += Number(inst.amount || l.installmentAmount || 0);
      }
    });

    const bal = enrichedLoans.reduce((acc, l) => acc + Number(l.balance || 0), 0);
    
    return { 
      totalExpected: expectedToday, 
      balance: bal, 
      filteredCollections: enrichedLoans 
    };
  }, [loans, clients]);

  // Sync state with computed values
  useEffect(() => {
    setCollections(filteredCollections);
    setTotalPendingToday(totalExpected);
    setTotalActiveBalance(balance);
  }, [filteredCollections, totalExpected, balance]);



  const handleDeleteLoan = (loan: any) => {
    setIsActionSheetOpen(false);
    showAlert({
      title: "Eliminar Préstamo",
      message: "¿Estás seguro de que deseas eliminar este préstamo permanentemente? Se borrarán también todos sus pagos.",
      type: "warning",
      onConfirm: async () => {
        try {
          // 1. Delete associated Payments
          const uid = auth.currentUser?.uid;
          const targetUid = profile?.ownerId || uid;
          const qPayments = query(
            collection(db, "payments"), 
            where("loanId", "==", loan.id),
            where("ownerId", "==", targetUid)
          );
          const paymentSnap = await getDocs(qPayments);
          const paymentDeletes = paymentSnap.docs.map(d => deleteDoc(doc(db, "payments", d.id)));
          await Promise.all(paymentDeletes);

          // 2. Delete the Loan
          await deleteDoc(doc(db, "loans", loan.id));

          // 3. Notification
          await addNotification(
            auth.currentUser?.uid || "",
            "Préstamo Eliminado",
            `Se eliminó el préstamo de ${loan.clientName}.`,
            "overdue"
          );

          showAlert({ title: "¡Listo!", message: "Préstamo y sus pagos eliminados correctamente.", type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: error.message, type: "error" });
        }
      }
    });
  };



  const renderCollectionItem = (item: any, index: number) => {
    // Cross-reference client data to get phone if missing in loan
    const clientData = clients.find(c => c.id === item.clientId);
    const clientPhone = item.clientPhone || clientData?.phone;
    
    const initial = item.clientName ? item.clientName[0].toUpperCase() : "M";
    const installmentAmt = item.installmentAmount || 0;

    const handleWhatsApp = async () => {
      if (clientPhone) {
        const phone = clientPhone.replace(/[^0-9]/g, "");
        const url = `whatsapp://send?phone=${phone}`;
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          await Linking.openURL(url);
        } else {
          showAlert({ title: "Error", message: "No se encontró WhatsApp instalado", type: "error" });
        }
      } else {
        showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono registrado", type: "info" });
      }
    };

    const handlePendiente = () => {
      navigation.navigate("Payments", { selectedLoan: item });
    };

    return (
      <Animated.View
        key={item.id}
        entering={FadeInRight.delay(index * 100).duration(500)}
        layout={LinearTransition.springify()}
        style={styles.collectionCard}
      >
        <View style={styles.cardMain}>
          {/* Avatar */}
          <View style={styles.avatarBox}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>

          {/* Centro: nombre + datos. Ocupa espacio restante */}
          <View style={styles.infoContainer}>
            <Text style={styles.clientName} numberOfLines={1} ellipsizeMode="tail">
              {item.clientName || "CLIENTE"}
            </Text>
            <View style={styles.detailsRow}>
              <Text style={styles.detailText}>{item.interest || 20}%•DIARIO</Text>
              <Text style={styles.detailText}>{item.installments || 24} VTAS REST.</Text>
            </View>
          </View>

          {/* Derecha: monto fijo */}
          <View style={styles.amountBlock}>
            <Text style={styles.amountText} numberOfLines={1}>
              {localization.currency} {installmentAmt.toFixed(2)}
            </Text>
          </View>
        </View>

        {/* Fila de acciones separada del contenido */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.iconBtn} onPress={handleWhatsApp}>
            <MessageCircle size={18} color="#00e5ff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => navigation.navigate("LoanCalendar", { loanId: item.id })}
          >
            <Calendar size={18} color="#8b5cf6" />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.pendienteBtn, { flex: 1 }]} onPress={handlePendiente}>
            <Text style={styles.pendienteText}>COBRAR</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => {
              setActionLoan(item);
              setIsActionSheetOpen(true);
            }}
          >
            <MoreVertical size={18} color={colors.subtext} />
          </TouchableOpacity>
        </View>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={colors.header} />

      {/* Header */}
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
        <Text style={styles.headerTitle}>Inicio</Text>
        <View style={styles.headerIcons}>
          {/* Trial Badge */}
          {!profile?.isPro && profile?.createdAt && (Date.now() - new Date(profile.createdAt).getTime()) / (1000 * 3600 * 24) < 7 && (
            <TouchableOpacity 
              style={styles.trialBadge}
              onPress={() => navigation.navigate("Membership")}
            >
              <LinearGradient
                colors={["#FFD700", "#FFA500"]}
                style={styles.trialGradient}
              >
                <Star size={12} color="white" fill="white" />
                <Text style={styles.trialText}>Prueba Premium</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}

          <TouchableOpacity 
            style={styles.iconCircle}
            onPress={() => navigation.navigate("Notifications")}
          >
            <Bell size={22} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Cartera Total - v2.0 Premium */}
        <Animated.View entering={FadeInUp} style={styles.portfolioCard}>
          <LinearGradient
            colors={["#00e5ff", "#00c288"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardGradient}
          >
            <View style={styles.portfolioHeader}>
              <ShieldCheck color="white" size={24} />
              <Text style={styles.portfolioLabel}>MI CARTERA TOTAL</Text>
            </View>
            <Text style={styles.portfolioValue}>{localization.currency} {totalActiveBalance.toFixed(2)}</Text>
            <View style={styles.portfolioDetails}>
              <View style={styles.portfolioItem}>
                <Text style={styles.portfolioSubLabel}>CLIENTES</Text>
                <Text style={styles.portfolioSubValue}>{collections.length}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.portfolioItem}>
                <Text style={styles.portfolioSubLabel}>ESTADO</Text>
                <Text style={styles.portfolioSubValue}>ACTIVO</Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Accesos Rápidos */}
        <Animated.View entering={FadeInUp.delay(50)} style={styles.quickToolsContainer}>
          <TouchableOpacity 
            style={styles.quickToolCard}
            onPress={() => navigation.navigate("Simulador")}
          >
            <View style={[styles.quickToolIconBox, { backgroundColor: '#00e5ff15' }]}>
              <Calculator size={22} color="#00e5ff" />
            </View>
            <Text style={styles.quickToolText}>Simulador</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickToolCard}
            onPress={() => navigation.navigate("Simulador")}
          >
            <View style={[styles.quickToolIconBox, { backgroundColor: '#8b5cf615' }]}>
              <TrendingUp size={22} color="#8b5cf6" />
            </View>
            <Text style={styles.quickToolText}>Cálculos</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickToolCard}
            onPress={() => navigation.navigate("Membership")}
          >
            <View style={[styles.quickToolIconBox, { backgroundColor: '#facc1515' }]}>
              <Star size={22} color="#facc15" />
            </View>
            <Text style={styles.quickToolText}>Premium</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Daily Progress Section */}
        <Animated.View entering={FadeInUp.delay(100)} style={styles.statsSection}>
          <View style={styles.statsHeader}>
            <View>
              <Text style={styles.sectionTitle}>Recaudo del Día</Text>
              <Text style={styles.sectionSubTitle}>Tu meta hoy: {formatCurrency(totalPendingToday)}</Text>
            </View>
            <View style={styles.progressCircle}>
              <Text style={styles.progressPercent}>
                {totalPendingToday > 0 ? Math.round((totalCollectedToday / totalPendingToday) * 100) : 0}%
              </Text>
            </View>
          </View>

          <View style={styles.progressBarBg}>
            <LinearGradient
              colors={["#00e5ff", "#00c288"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.progressBarFill, { width: `${Math.min(100, totalPendingToday > 0 ? (totalCollectedToday / totalPendingToday) * 100 : 0)}%` }]}
            />
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>COBRADO</Text>
              <Text style={[styles.statValue, { color: "#00e5ff" }]}>{localization.currency} {totalCollectedToday.toFixed(2)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>PENDIENTE</Text>
              <Text style={[styles.statValue, { color: "#f59e0b" }]}>{localization.currency} {(totalPendingToday - totalCollectedToday > 0 ? totalPendingToday - totalCollectedToday : 0).toFixed(2)}</Text>
            </View>
          </View>
        </Animated.View>

        <Text style={[styles.sectionTitle, { marginTop: 25, marginBottom: 15 }]}>Lista de Cobros</Text>
        
        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 50 }} />
        ) : filteredCollections.length > 0 ? (
          filteredCollections.map((item, index) => renderCollectionItem(item, index))
        ) : (
          <Animated.View entering={FadeInUp.delay(300)} style={styles.emptyContainer}>
            <ShieldCheck size={48} color={colors.border} />
            <Text style={styles.emptyText}>No hay cobros para hoy</Text>
          </Animated.View>
        )}

        {/* Debug/Recent Payments section to verify synchronization */}
        <Text style={[styles.sectionTitle, { marginTop: 35, marginBottom: 15 }]}>Cobros Recientes (Hoy)</Text>
        <View style={styles.statsSection}>
           {totalCollectedToday > 0 ? (
             <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 18 }}>
               Se han registrado {localization.currency} {totalCollectedToday.toFixed(2)} hoy.
             </Text>
           ) : (
             <Text style={{ color: colors.subtext, fontWeight: "600" }}>No hay pagos registrados hoy aún.</Text>
           )}
           <TouchableOpacity 
             style={{ marginTop: 15, backgroundColor: colors.background, padding: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: colors.border }}
             onPress={() => navigation.navigate("PaymentHistory")}
           >
             <Text style={{ color: colors.primary, fontWeight: "800" }}>VER HISTORIAL COMPLETO</Text>
           </TouchableOpacity>
        </View>
      </ScrollView>



      {/* Action Sheet Modal */}
      <Modal visible={isActionSheetOpen} animationType="slide" transparent={true}>
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setIsActionSheetOpen(false)}
        />
        <View style={styles.sheetContent}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{actionLoan?.clientName || "Cliente"}</Text>
          <Text style={styles.sheetSubTitle}>Saldo: {localization.currency} {actionLoan?.balance?.toFixed(2) || "0.00"}</Text>

          {[
            {
              icon: PlusCircle,
              label: "Registrar Cobro",
              color: "#00c288",
              onPress: () => {
                setIsActionSheetOpen(false);
                navigation.navigate("Payments", { selectedLoan: actionLoan });
              },
            },
            {
              icon: MessageCircle,
              label: "Contactar por WhatsApp",
              color: "#25d366",
              onPress: () => {
                setIsActionSheetOpen(false);
                const clientData = clients.find(c => c.id === actionLoan?.clientId);
                const phoneNum = actionLoan?.clientPhone || clientData?.phone;
                
                if (phoneNum) {
                  const phone = phoneNum.replace(/[^0-9]/g, "");
                  Linking.openURL(`whatsapp://send?phone=${phone}`).catch(() =>
                    showAlert({ title: "Error", message: "WhatsApp no encontrado", type: "error" })
                  );
                } else {
                  showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono registrado", type: "warning" });
                }
              },
            },
            {
              icon: Calendar,
              label: "Ver Tarjeta de Control",
              color: "#8b5cf6",
              onPress: () => {
                setIsActionSheetOpen(false);
                navigation.navigate("LoanCalendar", { loanId: actionLoan.id });
              },
            },
            {
              icon: FileText,
              label: "Ver/Enviar Recibo",
              color: "#00e5ff",
              onPress: () => {
                setIsActionSheetOpen(false);
                navigation.navigate("Receipt", { loanId: actionLoan.id });
              },
            },
            {
              icon: ClipboardList,
              label: "Ver Todos los Préstamos",
              color: "#00e5ff",
              onPress: () => { setIsActionSheetOpen(false); navigation.navigate("Loans"); },
            },
            {
              icon: Siren,
              label: "Enviar Advertencia de Mora",
              color: "#ef4444",
              onPress: () => {
                setIsActionSheetOpen(false);
                
                // Calculate overdue dates
                let overdueStr = "";
                if (actionLoan?.schedule && actionLoan?.startDate) {
                  const start = new Date(actionLoan.startDate);
                  const overdue = actionLoan.schedule
                    .filter((s: any, idx: number) => {
                      const date = new Date(start.getTime() + idx * 24 * 60 * 60 * 1000);
                      return s.status === "pending" && date < new Date();
                    })
                    .slice(0, 5)
                    .map((s: any) => {
                       const d = new Date(start.getTime() + (s.day - 1) * 24 * 60 * 60 * 1000);
                       return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
                    });
                  overdueStr = overdue.join(", ");
                }

                navigation.navigate("Receipt", {
                  loan: {
                    ...actionLoan,
                    remainingBalance: actionLoan.balance,
                    overdueDates: overdueStr || "Varias fechas",
                  },
                  paymentInfo: {
                    amount: actionLoan.installmentAmount,
                    date: new Date().toLocaleDateString(),
                  },
                  type: "fine",
                });
              },
            },
            {
              icon: Trash2,
              label: "Eliminar Préstamo",
              color: "#ef4444",
              danger: true,
              onPress: () => handleDeleteLoan(actionLoan),
            },
          ].map((opt, i, array) => (
            <TouchableOpacity 
              key={i} 
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingVertical: 18,
                borderBottomWidth: i < array.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }} 
              onPress={opt.onPress}
            >
              <View style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: opt.color + "15",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 16
              }}>
                <opt.icon size={20} color={opt.color} />
              </View>
              <Text style={{
                color: opt.danger ? colors.danger : colors.text,
                fontSize: 16,
                fontWeight: "700"
              }}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setIsActionSheetOpen(false)}
          >
            <Text style={styles.cancelText}>Cancelar</Text>
          </TouchableOpacity>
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
    backgroundColor: colors.header,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -1,
  },
  headerIcons: { flexDirection: "row", gap: 12, alignItems: "center" },
  trialBadge: {
    borderRadius: 12,
    overflow: "hidden",
    elevation: 8,
    shadowColor: "#FFD700",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  trialGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 5,
  },
  trialText: {
    color: "white",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    textShadowColor: "rgba(0,0,0,0.3)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: { paddingBottom: 100 },
  
  portfolioCard: { marginHorizontal: 20, borderRadius: 32, overflow: "hidden", marginBottom: 25 },
  cardGradient: { padding: 30 },
  portfolioHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 15 },
  portfolioLabel: { color: "rgba(255,255,255,0.8)", fontSize: 13, fontWeight: "800", letterSpacing: 1 },
  portfolioValue: { color: "white", fontSize: 38, fontWeight: "900", marginBottom: 25, letterSpacing: -1 },
  portfolioDetails: { flexDirection: "row", alignItems: "center", gap: 30 },
  portfolioItem: { gap: 5 },
  portfolioSubLabel: { color: "rgba(255,255,255,0.6)", fontSize: 10, fontWeight: "900" },
  portfolioSubValue: { color: "white", fontSize: 16, fontWeight: "900" },
  divider: { width: 1, height: 30, backgroundColor: "rgba(255,255,255,0.2)" },

  statsSection: { marginHorizontal: 20, backgroundColor: colors.card, padding: 25, borderRadius: 32, borderWidth: 1, borderColor: colors.border },
  statsHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 25 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "900", letterSpacing: -0.5 },
  sectionSubTitle: { color: colors.subtext, fontSize: 13, marginTop: 4, fontWeight: "600" },
  progressCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.background, borderWidth: 4, borderColor: colors.primary, justifyContent: "center", alignItems: "center" },
  progressPercent: { color: colors.primary, fontSize: 16, fontWeight: "900" },
  progressBarBg: { height: 8, backgroundColor: colors.background, borderRadius: 4, marginBottom: 25, overflow: "hidden" },
  progressBarFill: { height: "100%", borderRadius: 4 },
  statsRow: { flexDirection: "row", gap: 12 },
  statCard: { flex: 1, backgroundColor: colors.background, padding: 15, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  statLabel: { color: colors.subtext, fontSize: 10, fontWeight: "900", marginBottom: 5 },
  statValue: { color: colors.text, fontSize: 16, fontWeight: "900" },

  collectionCard: {
    backgroundColor: colors.card,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  cardMain: { flexDirection: "row", padding: 16, alignItems: "center" },
  avatarBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.primary + "18",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  avatarText: { color: colors.primary, fontSize: 18, fontWeight: "900" },
  infoContainer: { flex: 1, marginLeft: 13, minWidth: 0 },
  clientName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 5,
    flexShrink: 1,
  },
  detailsRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  detailText: { color: colors.subtext, fontSize: 11, fontWeight: "700" },
  amountBlock: {
    alignItems: "flex-end",
    marginLeft: 10,
    flexShrink: 0,
  },
  amountText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  iconBtn: {
    padding: 9,
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pendienteBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    height: 38,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  pendienteText: { color: colors.background, fontSize: 12, fontWeight: "900" },

  emptyContainer: { alignItems: "center", padding: 60, gap: 15 },
  emptyText: { color: colors.subtext, fontSize: 15, fontWeight: "700" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: colors.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, minHeight: "85%", padding: 25, borderWidth: 1, borderColor: colors.border },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 30 },
  modalTitle: { color: colors.text, fontSize: 26, fontWeight: "900", letterSpacing: -1 },
  modalBody: { flex: 1 },
  inputLabel: { color: colors.subtext, fontSize: 11, fontWeight: "900", textTransform: "uppercase", marginBottom: 8, letterSpacing: 1, marginLeft: 4 },
  clientSelector: { flexDirection: "row", alignItems: "center", backgroundColor: colors.background, height: 60, borderRadius: 20, paddingHorizontal: 20, borderWidth: 1, borderColor: colors.border, marginBottom: 20 },
  selectorText: { color: colors.text, fontSize: 16, fontWeight: "600", marginLeft: 12 },
  pickerContainer: { backgroundColor: colors.background, borderRadius: 20, borderWidth: 1, borderColor: colors.border, marginBottom: 20, overflow: "hidden" },
  pickerItem: { padding: 18, borderBottomWidth: 1, borderBottomColor: colors.border },
  pickerItemText: { color: colors.text, fontSize: 16 },
  noClientsText: { color: colors.subtext, padding: 20, textAlign: "center" },
  row: { flexDirection: "row", gap: 15 },
  inputGroup: { flex: 1, marginBottom: 20 },
  input: { backgroundColor: colors.background, height: 60, borderRadius: 20, paddingHorizontal: 20, color: colors.text, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  summaryBox: { backgroundColor: colors.primary + "10", padding: 20, borderRadius: 24, borderWidth: 1, borderColor: colors.primary + "30", marginBottom: 25, alignItems: "center" },
  summaryLabel: { color: colors.primary, fontSize: 12, fontWeight: "900", marginBottom: 5 },
  summaryValue: { color: colors.text, fontSize: 36, fontWeight: "900" },
  submitButton: { backgroundColor: colors.primary, height: 65, borderRadius: 24, justifyContent: "center", alignItems: "center", elevation: 8, shadowColor: colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12 },
  submitButtonText: { color: colors.background, fontSize: 18, fontWeight: "900" },

  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)" },
  sheetContent: { backgroundColor: colors.card, borderTopLeftRadius: 35, borderTopRightRadius: 35, padding: 25, position: "absolute", bottom: 0, width: "100%", borderWidth: 1, borderColor: colors.border },
  sheetHandle: { width: 50, height: 6, backgroundColor: colors.border, borderRadius: 3, alignSelf: "center", marginBottom: 20 },
  sheetTitle: { color: colors.text, fontSize: 24, fontWeight: "900", marginBottom: 5 },
  sheetSubTitle: { color: colors.subtext, fontSize: 14, marginBottom: 25 },
  sheetOption: { flexDirection: "row", alignItems: "center", paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: colors.border },
  optionIcon: { fontSize: 24, marginRight: 15 },
  optionText: { color: colors.text, fontSize: 17, fontWeight: "700" },
  cancelButton: { marginTop: 20, height: 60, borderRadius: 20, backgroundColor: colors.background, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.danger, fontSize: 16, fontWeight: "800" },
  quickToolsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 20,
  },
  quickToolCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 24,
    paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickToolIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  quickToolText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
});
