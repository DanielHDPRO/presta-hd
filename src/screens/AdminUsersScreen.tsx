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
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  setDoc,
  deleteDoc,
  Timestamp,
  query,
  orderBy,
} from "@react-native-firebase/firestore";
import { auth } from "../firebase";
import { useAlert } from "../contexts/AlertContext";
import { useTheme } from "../contexts/ThemeContext";

const { width } = Dimensions.get("window");

export const AdminUsersScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { showAlert } = useAlert();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Advanced License States
  const [editAmount, setEditAmount] = useState("1");
  const [editUnit, setEditUnit] = useState<"days" | "months">("months");
  const [editOperation, setEditOperation] = useState<"add" | "sub">("add");
  const [editIsPro, setEditIsPro] = useState(false);
  const [editIsBlocked, setEditIsBlocked] = useState(false);
  const [editIsTrial, setEditIsTrial] = useState(false);
  const [editIsAdmin, setEditIsAdmin] = useState(false);

  const isFirstLoad = useRef(true);

  useEffect(() => {
    const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snap) => {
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
    setEditIsPro(user.isPro || false);
    setEditIsTrial(!user.isPro && !user.isBlocked);
    setEditIsBlocked(user.isBlocked || false);
    setEditIsAdmin(user.role === "admin");
    setEditAmount("1");
    setEditUnit("months");
    setEditOperation("add");
    setIsEditModalOpen(true);
  };

  const getTimestamp = (expiry: any) => {
    if (!expiry) return Date.now();
    if (typeof expiry === "number") return expiry;
    if (expiry?.seconds) return expiry.seconds * 1000;
    if (expiry instanceof Date) return expiry.getTime();
    try {
      return new Date(expiry).getTime();
    } catch {
      return Date.now();
    }
  };

  const calculateNewExpiry = () => {
    if (!selectedUser) return Date.now();
    const currentExpiry = getTimestamp(selectedUser.subscriptionExpiresAt);
    const now = Date.now();
    const baseTime = currentExpiry > now ? currentExpiry : now;
    
    const amount = parseInt(editAmount) || 0;
    let delta = 0;
    if (editUnit === "days") {
      delta = amount * 24 * 60 * 60 * 1000;
    } else {
      delta = amount * 30 * 24 * 60 * 60 * 1000;
    }

    return editOperation === "add" ? baseTime + delta : baseTime - delta;
  };

  const handleSaveWithConfirmation = () => {
    if (!selectedUser) return;
    
    let message = `¿Deseas aplicar los cambios para ${selectedUser.name || 'este usuario'}?`;
    let confirmTitle = "Confirmar cambios";
    
    if (editIsBlocked) {
      confirmTitle = "⚠️ SUSPENDER USUARIO";
      message = "Has marcado la opción SUSPENDER. El usuario no podrá acceder a la aplicación. ¿Estás seguro?";
    } else if (editIsAdmin && (selectedUser.role !== 'admin')) {
      confirmTitle = "⚡ ACTIVAR MODO DIOS";
      message = "Vas a otorgar permisos de ADMINISTRADOR a este usuario. ¿Confirmar?";
    }

    showAlert({
      title: confirmTitle,
      message: message,
      type: "warning",
      onConfirm: saveUserSubscription
    });
  };

  const saveUserSubscription = async () => {
    if (!selectedUser) return;
    setIsSaving(true);
    try {
      const newExpiry = calculateNewExpiry();

      await updateDoc(doc(db, "users", selectedUser.id), {
        subscriptionExpiresAt: newExpiry,
        isPro: editIsPro,
        isBlocked: editIsBlocked,
        role: editIsAdmin ? "admin" : "user",
        membershipType: editIsPro ? "Premium" : "Free",
        isActive: !editIsBlocked,
      });

      showAlert({ title: "Éxito", message: "Usuario actualizado correctamente.", type: "success" });
      setIsEditModalOpen(false);
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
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
              await deleteDoc(doc(db, "users", userId));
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
      await setDoc(doc(db, "users", userId), {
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

  const newExpiryDate = calculateNewExpiry();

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
              style={[styles.userCard, user.isBlocked && { borderColor: '#ef444430' }]}
              onPress={() => openEditUser(user)}
            >
              <View style={[styles.avatarBox, user.isPro && { borderColor: '#facc1550', backgroundColor: '#facc1510' }]}>
                {user.photoURL ? (
                  <Image source={{ uri: user.photoURL }} style={styles.userPhoto} />
                ) : (
                  <UserIcon
                    size={24}
                    color={user.isPro ? "#facc15" : user.isBlocked ? "#ef4444" : "#00c288"}
                  />
                )}
              </View>
              <View style={styles.userInfo}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={styles.userName}>{user.name || "Usuario"}</Text>
                  <View style={{ flexDirection: 'row', gap: 5 }}>
                    {user.isBlocked && (
                      <View style={[styles.proBadge, { backgroundColor: '#ef444420', borderColor: '#ef444440' }]}>
                        <Text style={[styles.proBadgeText, { color: '#ef4444' }]}>BLOCK</Text>
                      </View>
                    )}
                    {user.isPro && (
                      <View style={styles.proBadge}>
                        <Text style={styles.proBadgeText}>PRO</Text>
                      </View>
                    )}
                    {!user.isPro && !user.isBlocked && (
                      <View style={[styles.proBadge, { backgroundColor: '#f59e0b20', borderColor: '#f59e0b40' }]}>
                        <Text style={[styles.proBadgeText, { color: '#f59e0b' }]}>PRUEBA</Text>
                      </View>
                    )}
                  </View>
                </View>
                <Text style={styles.userEmail}>{user.email}</Text>
                
                <View style={styles.userMeta}>
                  <View style={styles.metaItem}>
                    <CalendarDays size={12} color={colors.subtext} />
                    <Text style={[styles.metaText, daysLeft < 5 && { color: colors.danger }]}>
                      {daysLeft} días
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Zap size={12} color={colors.subtext} />
                    <Text style={styles.metaText}>
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "N/A"}
                    </Text>
                  </View>
                </View>
              </View>
              <ChevronRight size={20} color="#30363d" />
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Modal Avanzado Gestión de Licencia (Estilo Captura) */}
      <Modal visible={isEditModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Gestión de Licencia</Text>
                <Text style={styles.modalSub}>{selectedUser?.name}</Text>
              </View>
              <TouchableOpacity onPress={() => setIsEditModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            {/* Sumar / Restar Toggle */}
            <View style={styles.opToggleContainer}>
              <TouchableOpacity 
                style={[styles.opBtn, editOperation === "add" && styles.opBtnActive]}
                onPress={() => setEditOperation("add")}
              >
                <Text style={[styles.opBtnText, editOperation === "add" && styles.opBtnTextActive]}>Sumar (+)</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.opBtn, editOperation === "sub" && styles.opBtnActive]}
                onPress={() => setEditOperation("sub")}
              >
                <Text style={[styles.opBtnText, editOperation === "sub" && styles.opBtnTextActive]}>Restar (-)</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.configGrid}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Cantidad</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={editAmount}
                  onChangeText={setEditAmount}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 15 }}>
                <Text style={styles.inputLabel}>Unidad</Text>
                <View style={styles.unitSelector}>
                  <TouchableOpacity 
                    style={[styles.unitBtn, editUnit === "days" && styles.unitBtnActive]}
                    onPress={() => setEditUnit("days")}
                  >
                    <Text style={[styles.unitBtnText, editUnit === "days" && styles.unitBtnTextActive]}>Días</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.unitBtn, editUnit === "months" && styles.unitBtnActive]}
                    onPress={() => setEditUnit("months")}
                  >
                    <Text style={[styles.unitBtnText, editUnit === "months" && styles.unitBtnTextActive]}>Meses</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View style={styles.previewBox}>
              <Text style={styles.previewLabel}>NUEVO VENCIMIENTO</Text>
              <Text style={styles.previewDate}>
                {new Date(newExpiryDate).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
              </Text>
            </View>

            <View style={styles.switchesContainer}>
              <View style={styles.switchRow}>
                <View style={styles.switchLabelGroup}>
                  <ShieldCheck size={20} color={editIsPro ? "#00e5ff" : "#6b7280"} />
                  <Text style={[styles.switchLabel, editIsPro && { color: "#00e5ff" }]}>Plan Premium</Text>
                </View>
                <Switch 
                  value={editIsPro}
                  onValueChange={(val) => { setEditIsPro(val); if (val) setEditIsTrial(false); }}
                  trackColor={{ false: "#30363d", true: "#00e5ff50" }}
                  thumbColor={editIsPro ? "#00e5ff" : "#8b949e"}
                />
              </View>



              <View style={styles.switchRow}>
                <View style={styles.switchLabelGroup}>
                  <Zap size={20} color={editIsTrial ? "#f59e0b" : "#6b7280"} />
                  <Text style={[styles.switchLabel, editIsTrial && { color: "#f59e0b" }]}>Modo Prueba (7 días)</Text>
                </View>
                <Switch 
                  value={editIsTrial}
                  onValueChange={(val) => {
                    setEditIsTrial(val);
                    if (val) {
                      setEditIsPro(false);
                      setEditAmount("7");
                      setEditUnit("days");
                      setEditOperation("add");
                    }
                  }}
                  trackColor={{ false: "#30363d", true: "#f59e0b50" }}
                  thumbColor={editIsTrial ? "#f59e0b" : "#8b949e"}
                />
              </View>

              <View style={[styles.switchRow, { borderTopWidth: 1, borderTopColor: '#30363d', paddingTop: 15, marginTop: 5 }]}>
                <View style={styles.switchLabelGroup}>
                  <ShieldAlert size={20} color={editIsBlocked ? "#ef4444" : "#6b7280"} />
                  <Text style={[styles.switchLabel, editIsBlocked && { color: "#ef4444" }]}>SUSPENDER USUARIO</Text>
                </View>
                <Switch 
                  value={editIsBlocked}
                  onValueChange={setEditIsBlocked}
                  trackColor={{ false: "#30363d", true: "#ef444450" }}
                  thumbColor={editIsBlocked ? "#ef4444" : "#8b949e"}
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.submitButton, { flex: 1, marginTop: 0 }]}
                onPress={handleSaveWithConfirmation}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color={colors.text} />
                ) : (
                  <Text style={styles.submitButtonText}>Aplicar Cambios</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleDeleteUser(selectedUser.id)}
                disabled={isSaving}
              >
                <Trash2 size={24} color={colors.danger} />
              </TouchableOpacity>
            </View>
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
    marginBottom: 5,
  },
  statValue: { fontSize: 18, fontWeight: "900" },
  userCard: {
    backgroundColor: colors.border,
    borderRadius: 20,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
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
  },
  userInfo: { flex: 1, marginLeft: 15 },
  userName: {
    fontSize: 14,
    fontWeight: "900",
    color: colors.text,
    marginBottom: 2,
  },
  userEmail: { fontSize: 11, color: colors.subtext, marginBottom: 6 },
  userStatus: { fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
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
  proToggleActive: {
    borderColor: colors.primary + "40",
    backgroundColor: "#00e5ff05",
  },
  proToggleText: {
    color: colors.subtext,
    fontSize: 15,
    fontWeight: "900",
  },
  userPhoto: {
    width: "100%",
    height: "100%",
    borderRadius: 15,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: colors.subtext,
    fontSize: 11,
    fontWeight: "700",
  },
  modalActions: {
    flexDirection: 'row',
    gap: 15,
    marginTop: 20,
    marginBottom: 20,
  },
  deleteBtn: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: "#ef444415",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ef444430",
  },
  opToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#0b0e14',
    borderRadius: 20,
    padding: 6,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#30363d',
  },
  opBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  opBtnActive: {
    backgroundColor: 'white',
  },
  opBtnText: {
    color: '#8b949e',
    fontSize: 14,
    fontWeight: '900',
  },
  opBtnTextActive: {
    color: '#0b0e14',
  },
  configGrid: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  unitSelector: {
    flexDirection: 'row',
    backgroundColor: '#0b0e14',
    borderRadius: 16,
    padding: 4,
    height: 60,
    borderWidth: 1,
    borderColor: '#30363d',
  },
  unitBtn: {
    flex: 1,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unitBtnActive: {
    backgroundColor: '#30363d',
  },
  unitBtnText: {
    color: '#8b949e',
    fontSize: 12,
    fontWeight: '900',
  },
  unitBtnTextActive: {
    color: 'white',
  },
  previewBox: {
    backgroundColor: '#00e5ff08',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#00e5ff20',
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
  switchesContainer: {
    backgroundColor: '#0b0e14',
    borderRadius: 24,
    padding: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#30363d',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  switchLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchLabel: {
    color: '#8b949e',
    fontSize: 15,
    fontWeight: '700',
  },
});
