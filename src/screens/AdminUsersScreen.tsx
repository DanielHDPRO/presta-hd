import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Modal,
  TextInput,
  Platform,
  Image,
  Switch,
} from "react-native";
import {
  Menu,
  Search,
  ShieldCheck,
  RotateCw,
  MessageCircle,
  MoreVertical,
  User as UserIcon,
  Gift,
  CheckCircle2,
  X,
  ShieldAlert,
  Trash2,
  Settings2,
  CalendarDays,
  Zap,
  ChevronRight,
  Crown,
} from "lucide-react-native";
import { db } from "../firebase";
import { auth } from "../firebase";
import { useAlert } from "../contexts/AlertContext";
import { useTheme } from "../contexts/ThemeContext";
import { PremiumLabel } from "../components/PremiumLabel";
import DateTimePicker from '@react-native-community/datetimepicker';

const { width } = Dimensions.get("window");

export const AdminUsersScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { showAlert } = useAlert();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  // Advanced License States
  const [isSaving, setIsSaving] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Picker States
  const [showPicker, setShowPicker] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'expiry' | 'start' | 'registration'>('expiry');

  const isFirstLoad = useRef(true);

  useEffect(() => {
    const unsubscribe = db.collection("users")
      .orderBy("createdAt", "desc")
      .onSnapshot((snap) => {
        if (!isFirstLoad.current) {
          snap.docChanges().forEach((change) => {
            const data = change.doc.data();
            if (change.type === "added") {
              showAlert({ title: "Nuevo Registro", message: `El usuario ${data.name || data.email} se acaba de registrar.`, type: "info" });
            }
            if (change.type === "modified") {
              if (data.lastLogin) {
                const loginTime = new Date(data.lastLogin).getTime();
                const now = Date.now();
                if (now - loginTime < 10000) {
                  showAlert({ title: "Usuario Conectado", message: `El usuario ${data.name || data.email} acaba de entrar.`, type: "info" });
                }
              }
            }
          });
        }

        const userList = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setUsers(userList);
        setLoading(false);
        isFirstLoad.current = false;
      });
    return () => unsubscribe();
  }, []);

  const openEditUser = (user: any) => {
    setSelectedUser(user);
    setIsEditModalOpen(true);
  };

  const getTimestamp = (expiry: any) => {
    if (!expiry) return null;
    if (typeof expiry === "number") return expiry;
    if (expiry?.seconds) return expiry.seconds * 1000;
    if (expiry?.toDate) return expiry.toDate().getTime();
    if (expiry instanceof Date) return expiry.getTime();
    try {
      const d = new Date(expiry);
      return isNaN(d.getTime()) ? null : d.getTime();
    } catch {
      return null;
    }
  };

  const formatDate = (val: any, fallback = "N/A") => {
    const ts = getTimestamp(val);
    if (!ts) return fallback;
    return new Date(ts).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const handleQuickAction = async (action: string, payload?: any) => {
    if (!selectedUser) return;
    
    let confirmMessage = "";
    switch(action) {
      case "TRIAL_7": confirmMessage = "Vas a establecer la cuenta en 7 Días de Prueba. ¿Continuar?"; break;
      case "TEST_EXPIRE": confirmMessage = "Vas a forzar la expiración de esta cuenta HOY MISMO. ¿Continuar?"; break;
      case "MAKE_PRO": confirmMessage = "Vas a otorgar ACCESO PREMIUM ILIMITADO. ¿Continuar?"; break;
      case "ADD_TIME": confirmMessage = `Vas a añadir ${payload.days} días a su suscripción actual. ¿Continuar?`; break;
      case "SUB_TIME": confirmMessage = `Vas a RESTAR ${payload.days} días a su suscripción actual. ¿Continuar?`; break;
      case "ADD_MONTHS": confirmMessage = `Vas a añadir ${payload.months} meses a su suscripción actual. ¿Continuar?`; break;
      case "SUB_MONTHS": confirmMessage = `Vas a RESTAR ${payload.months} meses a su suscripción actual. ¿Continuar?`; break;
      case "SET_DAYS": confirmMessage = `Vas a establecer exactamente ${payload.days} días de suscripción desde HOY. ¿Continuar?`; break;
      case "TOGGLE_BLOCK": confirmMessage = selectedUser.isBlocked ? "¿Desbloquear a este usuario?" : "⚠️ ¿SUSPENDER y bloquear el acceso a este usuario?"; break;
      case "TOGGLE_ADMIN": confirmMessage = selectedUser.role === "admin" ? "¿Quitar permisos de administrador?" : "⚡ ¿Otorgar permisos de MODO DIOS (Admin)?"; break;
      case "DELETE_USER": confirmMessage = "⚠️ ¿ESTÁS SEGURO? Esta acción ELIMINARÁ permanentemente al usuario y no se puede deshacer."; break;
      case "FIX_START_DATE": confirmMessage = "Se establecerá el inicio de membresía como HOY. ¿Continuar?"; break;
      case "FIX_CREATED_AT": confirmMessage = "Se establecerá la fecha de registro como HOY para corregir el N/A. ¿Continuar?"; break;
      case "SET_START_DAYS": confirmMessage = `Vas a establecer que la membresía inició hace ${payload.days} días. ¿Continuar?`; break;
      case "SET_EXPIRY_DATE": confirmMessage = `Vas a cambiar el VENCIMIENTO al ${formatDate(payload.date)}. ¿Continuar?`; break;
      case "SET_START_DATE": confirmMessage = `Vas a cambiar el INICIO al ${formatDate(payload.date)}. ¿Continuar?`; break;
      case "SET_REGISTRATION_DATE": confirmMessage = `Vas a cambiar la fecha de REGISTRO al ${formatDate(payload.date)}. ¿Continuar?`; break;
    }

    showAlert({
      title: "Confirmar Acción",
      message: confirmMessage,
      type: "warning",
      onConfirm: async () => {
        setIsSaving(true);
        try {
          const now = Date.now();
          const currentExp = getTimestamp(selectedUser.subscriptionExpiresAt);
          // Cambiado: Ahora siempre sumamos desde HOY, no acumulamos sobre el futuro si así se prefiere
          const baseTime = now;
          let updates: any = {};
          
          if (action === "TRIAL_7") {
            updates = { subscriptionExpiresAt: now + (7 * 24 * 60 * 60 * 1000), isPro: false, membershipType: "Free" };
          } else if (action === "TEST_EXPIRE") {
            updates = { subscriptionExpiresAt: now - (24 * 60 * 60 * 1000), isPro: false, membershipType: "Free" };
          } else if (action === "MAKE_PRO") {
            updates = { isPro: true, membershipType: "Premium", subscriptionExpiresAt: now + (365 * 10 * 24 * 60 * 60 * 1000), subscriptionStartedAt: now };
          } else if (action === "ADD_TIME") {
            updates = { subscriptionExpiresAt: baseTime + (payload.days * 24 * 60 * 60 * 1000), isPro: true, membershipType: "Premium" };
            if (!selectedUser.subscriptionStartedAt) updates.subscriptionStartedAt = now;
          } else if (action === "ADD_MONTHS") {
            updates = { subscriptionExpiresAt: baseTime + (payload.months * 30 * 24 * 60 * 60 * 1000), isPro: true, membershipType: "Premium" };
            if (!selectedUser.subscriptionStartedAt) updates.subscriptionStartedAt = now;
          } else if (action === "SUB_TIME") {
            updates = { subscriptionExpiresAt: currentExp - (payload.days * 24 * 60 * 60 * 1000) };
          } else if (action === "SUB_MONTHS") {
            updates = { subscriptionExpiresAt: currentExp - (payload.months * 30 * 24 * 60 * 60 * 1000) };
          } else if (action === "SET_DAYS") {
            updates = { subscriptionExpiresAt: now + (payload.days * 24 * 60 * 60 * 1000) };
          } else if (action === "TOGGLE_BLOCK") {
            updates = { isBlocked: !selectedUser.isBlocked, isActive: !!selectedUser.isBlocked };
          } else if (action === "TOGGLE_ADMIN") {
            updates = { role: selectedUser.role === "admin" ? "user" : "admin" };
          } else if (action === "DELETE_USER") {
            await db.collection("users").doc(selectedUser.id).delete();
            showAlert({ title: "Eliminado", message: "Usuario borrado permanentemente.", type: "success" });
            setIsEditModalOpen(false);
            return; // Exit early as user is gone
          } else if (action === "FIX_START_DATE") {
            updates = { subscriptionStartedAt: now };
          } else if (action === "FIX_CREATED_AT") {
            updates = { createdAt: now };
          } else if (action === "SET_START_DAYS") {
            updates = { subscriptionStartedAt: now - (payload.days * 24 * 60 * 60 * 1000) };
          } else if (action === "SET_EXPIRY_DATE") {
            updates = { subscriptionExpiresAt: payload.date };
          } else if (action === "SET_START_DATE") {
            updates = { subscriptionStartedAt: payload.date };
          } else if (action === "SET_REGISTRATION_DATE") {
            updates = { createdAt: payload.date };
          }

          await db.collection("users").doc(selectedUser.id).update(updates);
          showAlert({ title: "Éxito", message: "Acción aplicada correctamente.", type: "success" });
          setIsEditModalOpen(false);
        } catch (error: any) {
          showAlert({ title: "Error", message: error.message, type: "error" });
        } finally {
          setIsSaving(false);
        }
      }
    });
  };

  const handleDeleteUser = (userId: string) => {
    showAlert({
      title: "⚠️ ACCIÓN CRÍTICA",
      message: "Estás a punto de ELIMINAR permanentemente a este usuario y todos sus datos. ¿Deseas continuar?",
      type: "error",
      buttons: [
        {
          text: "SÍ, ELIMINAR TODO",
          style: "destructive",
          onPress: async () => {
            setIsSaving(true);
            try {
              await db.collection("users").doc(userId).delete();
              showAlert({ title: "BORRADO", message: "El usuario ha sido erradicado del sistema.", type: "success" });
              setIsEditModalOpen(false);
            } catch (error: any) {
              showAlert({ title: "Error", message: error.message, type: "error" });
            } finally {
              setIsSaving(false);
            }
          },
        },
        { text: "CANCELAR", style: "cancel" },
      ],
    });
  };

  const calculateDaysLeft = (expiry: any) => {
    const expiryTime = getTimestamp(expiry);
    const diff = expiryTime - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  const handleAddCollector = async () => {
    if (!newName || !newEmail) {
      showAlert({ title: "Error", message: "Completa todos los campos", type: "error" });
      return;
    }
    setIsSaving(true);
    try {
      const userId = Math.random().toString(36).substring(7);
      await db.collection("users").doc(userId).set({
        id: userId,
        name: newName,
        email: newEmail?.toLowerCase() || "",
        role: "collector",
        ownerId: auth.currentUser?.uid,
        isActive: true,
        createdAt: new Date().toISOString(),
      });
      showAlert({ title: "Éxito", message: "Cobrador invitado correctamente.", type: "success" });
      setIsModalOpen(false);
      setNewName("");
      setNewEmail("");
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const StatBox = ({ label, value, color }: any) => (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color: color || "#00c288" }]}>
        {value}
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const currentExpiryDate = selectedUser ? getTimestamp(selectedUser.subscriptionExpiresAt) : Date.now();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={colors.header} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()}>
          <Menu size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Gestión Usuarios</Text>
        <View style={styles.headerIcons}>
          <TouchableOpacity style={styles.headerIcon}>
            <Search size={24} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIcon}>
            <Settings2 size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.statsRow}>
          <StatBox label="TOTAL" value={users.length} color={colors.primary} />
          <StatBox label="PRO" value={users.filter(u => u.isPro).length} color="#facc15" />
          <StatBox label="ACTIVOS" value={users.filter(u => !u.isBlocked).length} color={colors.accent} />
          <StatBox label="SUSPEN" value={users.filter(u => u.isBlocked).length} color={colors.danger} />
        </View>

        {/* User List */}
        {users.map((user) => {
          const daysLeft = calculateDaysLeft(user.subscriptionExpiresAt);
          return (
            <TouchableOpacity 
              key={user.id} 
              style={[
                styles.userCard, 
                user.isPro && { borderColor: '#00e5ff30', backgroundColor: '#00e5ff05' },
                user.isBlocked && { borderColor: '#ef444430', backgroundColor: '#ef444405' }
              ]}
              onPress={() => openEditUser(user)}
            >
              {/* Header: Avatar, Name, Email, Tags */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                <View style={[styles.avatarBox, user.isPro && { borderColor: '#00e5ff50', backgroundColor: '#00e5ff10' }]}>
                  {user.photoURL ? (
                    <Image source={{ uri: user.photoURL }} style={styles.userPhoto} resizeMode="cover" />
                  ) : (
                    <Text style={{ color: user.isPro ? "#00e5ff" : user.isBlocked ? "#ef4444" : "#00c288", fontSize: 20, fontWeight: '900' }}>
                      {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U"}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1, marginLeft: 15 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.userName} numberOfLines={1}>{user.name || "Usuario"}</Text>
                      <Text style={styles.userEmail} numberOfLines={1}>{user.email}</Text>
                    </View>
                    {/* Tags */}
                    <View style={{ flexDirection: 'row', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {user.isBlocked && (
                        <PremiumLabel text="BLOCK" color="#ef4444" />
                      )}
                      {user.role === "admin" && (
                        <PremiumLabel text="ADMIN" color="#8b5cf6" />
                      )}
                      {user.isPro ? (
                        <PremiumLabel text="100% PREMIUM" color="#00e5ff" icon={Crown} />
                      ) : !user.isBlocked && user.role !== "admin" ? (
                        <PremiumLabel text="PRUEBA" color="#f59e0b" />
                      ) : null}
                    </View>
                  </View>
                </View>
              </View>

              {/* Data Grid */}
              <View style={{ backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <CalendarDays size={12} color={colors.subtext} style={{ marginRight: 6 }} />
                      <Text style={{ color: colors.subtext, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 }}>TIEMPO RESTANTE</Text>
                    </View>
                    <Text style={[{ fontSize: 16, fontWeight: '900', color: colors.text }, daysLeft < 5 && { color: colors.danger }]}>
                      {daysLeft} días
                    </Text>
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Zap size={12} color={colors.subtext} style={{ marginRight: 6 }} />
                      <Text style={{ color: colors.subtext, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 }}>VENCIMIENTO</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                      {formatDate(user.subscriptionExpiresAt)}
                    </Text>
                  </View>
                </View>

                {/* Membership Start Date */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 10, marginBottom: 10 }}>
                   <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                     <ShieldCheck size={12} color="#00c288" style={{ marginRight: 6 }} />
                     <Text style={{ color: colors.subtext, fontSize: 11, fontWeight: '600' }}>Inicio Membresía:</Text>
                   </View>
                   <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
                     {formatDate(user.subscriptionStartedAt, "No iniciada")}
                   </Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 10 }}>
                   <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                     <UserIcon size={12} color={colors.subtext} style={{ marginRight: 6 }} />
                     <Text style={{ color: colors.subtext, fontSize: 11, fontWeight: '600' }}>Registro:</Text>
                   </View>
                   <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
                      {formatDate(user.createdAt)}
                   </Text>
                </View>
              </View>

            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Modal Avanzado Gestión de Licencia (Estilo Captura) */}
      <Modal visible={isEditModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Gestión de Licencia</Text>
                <Text style={styles.modalSub} numberOfLines={1}>{selectedUser?.name}</Text>
              </View>
              <TouchableOpacity onPress={() => setIsEditModalOpen(false)} style={styles.closeBtn}>
                <X size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>


            <View style={{ marginBottom: 20 }}>
              <Text style={styles.sectionHeader}>ACCIONES RÁPIDAS (RESETEO)</Text>
              <View style={styles.quickActionsGrid}>
                <TouchableOpacity style={[styles.quickBtn, { backgroundColor: '#f59e0b20', borderColor: '#f59e0b50' }]} onPress={() => handleQuickAction("TRIAL_7")}>
                  <Zap size={20} color="#f59e0b" style={{ marginBottom: 8 }} />
                  <Text style={[styles.quickBtnText, { color: '#f59e0b' }]}>7 Días Prueba</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.quickBtn, { backgroundColor: '#ef444420', borderColor: '#ef444450' }]} onPress={() => handleQuickAction("TEST_EXPIRE")}>
                  <ShieldAlert size={20} color="#ef4444" style={{ marginBottom: 8 }} />
                  <Text style={[styles.quickBtnText, { color: '#ef4444' }]}>Forzar Expirar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.quickBtn, { backgroundColor: '#00e5ff20', borderColor: '#00e5ff50' }]} onPress={() => handleQuickAction("MAKE_PRO")}>
                  <Crown size={20} color="#00e5ff" style={{ marginBottom: 8 }} />
                  <Text style={[styles.quickBtnText, { color: '#00e5ff' }]}>Hacer Premium</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ marginBottom: 25 }}>
              <Text style={styles.sectionHeader}>AÑADIR TIEMPO (SUMAR)</Text>
              <View style={styles.timeBtnsRow}>
                <TouchableOpacity style={[styles.timeBtn, { borderColor: '#22c55e40' }]} onPress={() => handleQuickAction("ADD_TIME", { days: 1 })}>
                  <Text style={[styles.timeBtnText, { color: '#22c55e' }]}>+1 Día</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.timeBtn, { borderColor: '#22c55e40' }]} onPress={() => handleQuickAction("ADD_MONTHS", { months: 1 })}>
                  <Text style={[styles.timeBtnText, { color: '#22c55e' }]}>+1 Mes</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.timeBtn, { borderColor: '#22c55e40' }]} onPress={() => handleQuickAction("ADD_MONTHS", { months: 3 })}>
                  <Text style={[styles.timeBtnText, { color: '#22c55e' }]}>+3 Meses</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.timeBtn, { borderColor: '#22c55e40' }]} onPress={() => handleQuickAction("ADD_TIME", { days: 365 })}>
                  <Text style={[styles.timeBtnText, { color: '#22c55e' }]}>+1 Año</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ marginBottom: 25 }}>
              <Text style={styles.sectionHeader}>CORREGIR TIEMPO (RESTAR)</Text>
              <View style={styles.timeBtnsRow}>
                <TouchableOpacity style={[styles.timeBtn, { borderColor: '#ef444440' }]} onPress={() => handleQuickAction("SUB_TIME", { days: 1 })}>
                  <Text style={[styles.timeBtnText, { color: '#ef4444' }]}>-1 Día</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.timeBtn, { borderColor: '#ef444440' }]} onPress={() => handleQuickAction("SUB_TIME", { days: 7 })}>
                  <Text style={[styles.timeBtnText, { color: '#ef4444' }]}>-7 Días</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.timeBtn, { borderColor: '#ef444440' }]} onPress={() => handleQuickAction("SUB_MONTHS", { months: 1 })}>
                  <Text style={[styles.timeBtnText, { color: '#ef4444' }]}>-1 Mes</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Visual Calendar Adjustment */}
            <View style={{ marginBottom: 25 }}>
              <Text style={styles.sectionHeader}>AJUSTE CON CALENDARIO VISUAL</Text>
              <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                <TouchableOpacity 
                  style={[styles.securityBtn, { flex: 1, minWidth: '45%', backgroundColor: '#00e5ff10', borderColor: '#00e5ff40' }]}
                  onPress={() => {
                    setPickerTarget('expiry');
                    setShowPicker(true);
                  }}
                >
                  <CalendarDays size={18} color="#00e5ff" />
                  <Text style={[styles.securityBtnText, { color: '#00e5ff', fontSize: 10 }]}>VENCIMIENTO</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.securityBtn, { flex: 1, minWidth: '45%', backgroundColor: '#8b5cf610', borderColor: '#8b5cf640' }]}
                  onPress={() => {
                    setPickerTarget('start');
                    setShowPicker(true);
                  }}
                >
                  <CalendarDays size={18} color="#8b5cf6" />
                  <Text style={[styles.securityBtnText, { color: '#8b5cf6', fontSize: 10 }]}>INICIO</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.securityBtn, { flex: 1, minWidth: '45%', backgroundColor: '#22c55e10', borderColor: '#22c55e40' }]}
                  onPress={() => {
                    setPickerTarget('registration');
                    setShowPicker(true);
                  }}
                >
                  <CalendarDays size={18} color="#22c55e" />
                  <Text style={[styles.securityBtnText, { color: '#22c55e', fontSize: 10 }]}>REGISTRO</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Picker Logic */}
            {showPicker && (
              <DateTimePicker
                value={new Date(getTimestamp(
                  pickerTarget === 'expiry' ? selectedUser.subscriptionExpiresAt : 
                  pickerTarget === 'start' ? selectedUser.subscriptionStartedAt : 
                  selectedUser.createdAt
                ) || Date.now())}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => {
                  setShowPicker(false);
                  if (event.type === 'set' && date) {
                    const action = 
                      pickerTarget === 'expiry' ? "SET_EXPIRY_DATE" : 
                      pickerTarget === 'start' ? "SET_START_DATE" : 
                      "SET_REGISTRATION_DATE";
                    handleQuickAction(action, { date: date.getTime() });
                  }
                }}
              />
            )}

            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>VENCIMIENTO ACTUAL</Text>
              <Text style={styles.previewDate}>
                {new Date(currentExpiryDate).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
              </Text>
            </View>

            <View style={{ marginBottom: 25 }}>
              <Text style={styles.sectionHeader}>REPARAR DATOS FALTANTES (N/A)</Text>
              <View style={styles.timeBtnsRow}>
                <TouchableOpacity style={[styles.timeBtn, { flex: 1, borderColor: '#00c28840' }]} onPress={() => handleQuickAction("FIX_START_DATE")}>
                  <ShieldCheck size={16} color="#00c288" style={{ marginBottom: 4 }} />
                  <Text style={[styles.timeBtnText, { color: '#00c288', fontSize: 10 }]}>Fijar Inicio HOY</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.timeBtn, { flex: 1, borderColor: '#00c28840' }]} onPress={() => handleQuickAction("FIX_CREATED_AT")}>
                  <UserIcon size={16} color="#00c288" style={{ marginBottom: 4 }} />
                  <Text style={[styles.timeBtnText, { color: '#00c288', fontSize: 10 }]}>Fijar Registro HOY</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ marginBottom: 20 }}>
              <Text style={styles.sectionHeader}>SEGURIDAD Y ROL</Text>
              <TouchableOpacity 
                style={[styles.securityBtn, selectedUser?.isBlocked ? { backgroundColor: '#22c55e20', borderColor: '#22c55e50' } : { backgroundColor: '#ef444420', borderColor: '#ef444450' }]}
                onPress={() => handleQuickAction("TOGGLE_BLOCK")}
              >
                {selectedUser?.isBlocked ? <CheckCircle2 size={20} color="#22c55e" /> : <ShieldAlert size={20} color="#ef4444" />}
                <Text style={[styles.securityBtnText, selectedUser?.isBlocked ? { color: '#22c55e' } : { color: '#ef4444' }]}>
                  {selectedUser?.isBlocked ? "DESBLOQUEAR USUARIO" : "SUSPENDER USUARIO"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.securityBtn, { marginTop: 10, backgroundColor: '#8b5cf620', borderColor: '#8b5cf650' }]}
                onPress={() => handleQuickAction("TOGGLE_ADMIN")}
              >
                <Crown size={20} color="#8b5cf6" />
                <Text style={[styles.securityBtnText, { color: '#8b5cf6' }]}>
                  {selectedUser?.role === "admin" ? "QUITAR MODO DIOS" : "ACTIVAR MODO DIOS (Admin)"}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 15, marginTop: 25, marginBottom: 10 }}>
              <TouchableOpacity 
                style={[styles.securityBtn, { flex: 1, backgroundColor: colors.border, borderColor: 'rgba(255,255,255,0.05)' }]}
                onPress={() => setIsEditModalOpen(false)}
              >
                <Text style={[styles.securityBtnText, { color: colors.text }]}>CERRAR PANEL</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.securityBtn, { width: 60, backgroundColor: '#ef444410', borderColor: '#ef444430' }]}
                onPress={() => handleQuickAction("DELETE_USER")}
              >
                <Trash2 size={20} color="#ef4444" />
              </TouchableOpacity>
            </View>

            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Invitar Cobrador */}
      <Modal visible={isModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nuevo Cobrador</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Nombre Completo</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. Juan Pérez"
                placeholderTextColor={colors.placeholder}
                value={newName}
                onChangeText={setNewName}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Correo Electrónico</Text>
              <TextInput
                style={styles.input}
                placeholder="juan@ejemplo.com"
                placeholderTextColor={colors.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
                value={newEmail}
                onChangeText={setNewEmail}
              />
            </View>

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleAddCollector}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <Text style={styles.submitButtonText}>Invitar Cobrador</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.card },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 10 : 15,
    paddingBottom: 15,
    backgroundColor: colors.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.5,
  },
  headerIcons: { flexDirection: "row", gap: 15 },
  headerIcon: { padding: 4 },
  scrollContent: { padding: 20 },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  pageTitle: { fontSize: 24, fontWeight: "900", color: colors.text },
  pageSubtitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.success,
    marginTop: 4,
  },
  refreshBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 30,
  },
  statBox: {
    width: (width - 70) / 4,
    backgroundColor: colors.border,
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: colors.subtext,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: { fontSize: 16, fontWeight: "900" },
  userCard: {
    backgroundColor: colors.border,
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarBox: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: colors.card,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden', // Added to ensure image stays inside
  },
  userPhoto: {
    width: "100%",
    height: "100%",
  },
  userInfo: { flex: 1, marginLeft: 15 },
  userName: {
    fontSize: 14,
    fontWeight: "900",
    color: colors.text,
    marginBottom: 2,
  },
  userEmail: { fontSize: 11, color: colors.subtext, marginBottom: 8 },
  cardActions: { flexDirection: "row", gap: 15 },
  giftBtn: {
    padding: 6,
    backgroundColor: "#f59e0b20",
    borderRadius: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.border,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  closeBtn: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },
  modalTitle: { color: colors.text, fontSize: 22, fontWeight: "900" },
  inputGroup: { marginBottom: 20 },
  inputLabel: {
    color: colors.subtext,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 8,
    textTransform: "uppercase",
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: 16,
    height: 60,
    paddingHorizontal: 20,
    color: colors.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  submitButton: {
    backgroundColor: colors.success,
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 20,
  },
  submitButtonText: { color: colors.text, fontSize: 16, fontWeight: "900" },
  proBadge: {
    backgroundColor: "#00e5ff20",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.primary + "40",
  },
  proBadgeText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: "900",
  },
  userMeta: {
    marginTop: 8,
    gap: 4,
  },
  daysLeft: {
    fontSize: 11,
    fontWeight: "800",
  },
  joinDate: {
    fontSize: 10,
    color: colors.subtext,
    fontWeight: "600",
  },
  modalSub: {
    color: colors.subtext,
    fontSize: 14,
    fontWeight: "600",
  },
  proToggle: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 15,
    marginBottom: 20,
  },
  sectionHeader: {
    color: '#8b949e',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 12,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  quickBtnText: {
    fontSize: 11,
    fontWeight: '900',
    marginTop: 4,
  },
  timeBtnsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timeBtn: {
    flex: 1,
    backgroundColor: '#0b0e14',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#30363d',
  },
  timeBtnText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '900',
  },
  securityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  securityBtnText: {
    fontSize: 14,
    fontWeight: '900',
  },
  previewBox: {
    backgroundColor: '#00e5ff08',
    borderRadius: 24,
    padding: 20,
    marginBottom: 25,
    borderWidth: 1,
    borderColor: '#00e5ff20',
    alignItems: 'center',
  },
  previewLabel: {
    color: '#00e5ff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
  },
  previewDate: {
    color: 'white',
    fontSize: 20,
    fontWeight: '900',
  },
});
