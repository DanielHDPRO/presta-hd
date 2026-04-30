import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Dimensions,
  Modal,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  StatusBar,
  Image,
} from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  FilePlus,
  Search,
  Wallet,
  Calendar,
  Calendar as CalendarIcon,
  X,
  Menu,
  Bell,
  User,
  Users,
  UserPlus,
  DollarSign,
  History,
  CheckCircle,
  FileText,
  Share2,
  Trash2,
  Camera,
  Sun,
  CalendarDays,
  CalendarRange,
} from "lucide-react-native";
import { LoanService, PaymentFrequency } from "../services/LoanService";
import { db, auth, storage } from "../firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
} from "@react-native-firebase/firestore";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import Animated, { FadeInUp, FadeInRight, FadeInDown } from "react-native-reanimated";
import { useAlert } from "../contexts/AlertContext";
import { addNotification } from "../services/NotificationService";
import * as ImagePicker from "expo-image-picker";

const { width } = Dimensions.get("window");

export const LoansScreen = ({ navigation, route }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [loans, setLoans] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const targetClientId = route?.params?.clientId;
  const targetClientName = route?.params?.clientName;

  // Modales
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<any | null>(null);

  // Formulario Nuevo Préstamo / Migración
  const [clientSearchText, setClientSearchText] = useState("");
  const [selectedClient, setSelectedClient] = useState<any | null>(null);
  const [amount, setAmount] = useState("");
  const [interest, setInterest] = useState("20");
  const [installments, setInstallments] = useState("24");
  const [paidInstallments, setPaidInstallments] = useState(""); // Advanced Migration
  const [isSaving, setIsSaving] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [loanPayments, setLoanPayments] = useState<any[]>([]);
  const [customStartDate, setCustomStartDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerValue, setDatePickerValue] = useState(new Date());

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDatePickerValue(selectedDate);
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      setCustomStartDate(`${year}-${month}-${day}`);
    }
  };
  const [clientPhone, setClientPhone] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientDni, setClientDni] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [clientCoords, setClientCoords] = useState<any>(null);
  const [clientPhotoUri, setClientPhotoUri] = useState<string | null>(null);
  const [isCreatingNewClient, setIsCreatingNewClient] = useState(false);
  const [frequency, setFrequency] = useState<PaymentFrequency>("diario");

  const handleSearchClient = (text: string) => {
    setClientSearchText(text);
    setShowClientPicker(true);
    setSelectedClient(null);
  };

  const handleSelectPhoto = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      showAlert({ title: "Permiso denegado", message: "Se requiere acceso a la galería para subir fotos.", type: "error" });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setClientPhotoUri(result.assets[0].uri);
    }
  };

  const handleCreateLoan = async () => {
    if (!clientSearchText.trim() || !amount)
      return showAlert({ title: "Atención", message: "Debes ingresar un cliente y un monto.", type: "warning" });
    
    if (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0)
      return showAlert({ title: "Monto inválido", message: "Por favor ingresa un monto numérico válido.", type: "warning" });
    
    try {
      setIsSaving(true);
      const uid = auth.currentUser?.uid;
      const ownerId = profile?.ownerId || uid;
      let finalClientId = selectedClient?.id;
      let finalClientName = selectedClient?.name || clientSearchText.trim();

      // 1. Prepare New Client if needed
      let uploadedPhotoUrl = "";
      let fullPhone = clientPhone.trim();
      
      if (!finalClientId) {
        finalClientId = Math.random().toString(36).substring(7);
        // Autocomplete phone code
        if (fullPhone && !fullPhone.startsWith("+")) {
          const onlyDigits = fullPhone.replace(/[^0-9]/g, "");
          fullPhone = (localization.code || "+51") + onlyDigits;
        }

        if (clientPhotoUri) {
          try {
            const fileName = clientPhotoUri.substring(clientPhotoUri.lastIndexOf('/') + 1);
            const reference = storage.ref(`clients/${finalClientId}/${fileName}`);
            await reference.putFile(clientPhotoUri);
            uploadedPhotoUrl = await reference.getDownloadURL();
          } catch (imgError) {
            console.log("Error uploading image:", imgError);
          }
        }
      }

      // 2. Loan Calculations
      const loanId = Math.random().toString(36).substring(7);
      const parsedAmount = parseFloat(amount) || 0;
      const parsedInterest = parseFloat(interest) || 20;
      const parsedInstallments = parseInt(installments) || 24;
      const paidCount = parseInt(paidInstallments) || 0;

      const total = parsedAmount * (1 + parsedInterest / 100);
      const installmentAmount = total / parsedInstallments;
      const newBalance = Math.max(0, total - (installmentAmount * paidCount));

      const startDateLocal = new Date(customStartDate + "T00:00:00");
      
      const loanSchedule = LoanService.generateSchedule(
        startDateLocal,
        parsedInstallments,
        frequency,
        installmentAmount
      );

      if (paidCount > 0) {
        for (let i = 0; i < Math.min(paidCount, loanSchedule.length); i++) {
          loanSchedule[i].status = "paid";
        }
      }

      const endDate = LoanService.calculateEndDate(startDateLocal, parsedInstallments, frequency);

      const newLoan = {
        id: loanId,
        clientId: finalClientId,
        clientName: finalClientName,
        ownerId: ownerId,
        createdBy: uid,
        amount: parsedAmount,
        interest: parsedInterest,
        totalAmount: total,
        balance: newBalance,
        installments: parsedInstallments,
        installmentAmount: installmentAmount,
        schedule: loanSchedule,
        frequency: frequency,
        status: newBalance <= 0 ? "paid" : "active",
        startDate: startDateLocal.toISOString(),
        endDate: endDate,
        createdAt: new Date().toISOString(),
      };

      // 3. Execute Writes in Parallel
      const writes = [];
      if (!selectedClient) {
        writes.push(setDoc(doc(db, "clients", finalClientId), {
          id: finalClientId,
          name: finalClientName,
          dni: clientDni.trim(),
          phone: fullPhone,
          address: clientAddress,
          photoURL: uploadedPhotoUrl,
          ownerId: ownerId,
          createdBy: uid,
          status: "active",
          createdAt: new Date().toISOString(),
          balance: 0,
          routeId: "general",
        }));
        
        addNotification(uid || "", "Nuevo Cliente", `Cliente ${finalClientName} creado.`, "new_client").catch(() => {});
      }

      writes.push(setDoc(doc(db, "loans", loanId), newLoan));
      await Promise.all(writes);

      // 4. UI Feedback
      setIsAddModalOpen(false);
      addNotification(uid || "", "Nuevo Préstamo", `Préstamo de S/ ${amount} para ${finalClientName}`, "new_client").catch(() => {});
      
      navigation.navigate("Receipt", {
        loan: {
          ...newLoan,
          remainingBalance: newBalance,
          paidInstallments: paidCount,
          totalInstallments: parsedInstallments,
        },
        type: "disbursement"
      });

      resetForm();
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };



  const resetForm = () => {
    setSelectedClient(null);
    setClientSearchText("");
    setAmount("");
    setInterest("20");
    setInstallments("24");
    setPaidInstallments("");
    setCustomStartDate(new Date().toLocaleDateString('en-CA'));
    setClientPhone("");
    setClientAddress("");
    setClientDni("");
    setClientCoords(null);
    setClientPhotoUri(null);
    setIsCreatingNewClient(false);
  };

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const targetUid = profile?.ownerId || uid;

    if (route?.params?.openAdd) {
      if (route?.params?.client) {
        setSelectedClient(route.params.client);
        setClientSearchText(route.params.client.name);
      }
      setIsAddModalOpen(true);
      navigation.setParams({ openAdd: undefined, client: undefined });
    }

    // Listen to Clients
    const qClients = query(
      collection(db, "clients"), 
      where("ownerId", "==", targetUid)
    );
    const unsubClients = onSnapshot(qClients,
      (snap) => {
        setClients(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
      },
    );

    // Listen to Loans
    const isCollector = profile?.role === "collector";

    const qLoans = isCollector
      ? query(
          collection(db, "loans"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(collection(db, "loans"), where("ownerId", "==", targetUid));

    const unsubLoans = onSnapshot(qLoans, (snap) => {
        setLoans(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
      },
    );

    return () => {
      unsubClients();
      unsubLoans();
    };
  }, [profile?.ownerId]);

  const [localization, setLocalization] = useState<{currency: string, code: string, flag?: string}>({ currency: "S/.", code: "+51" });

  useEffect(() => {
    const loadLocalization = async () => {
      const saved = await AsyncStorage.getItem("userCountry");
      if (saved) {
        const parsed = JSON.parse(saved);
        setLocalization({ currency: parsed.currency, code: parsed.code });
      }
    };
    loadLocalization();
  }, []);

  const formatCurrency = (val: number) => {
    return `${localization.currency} ${val.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const loansWithClients = loans
    .map((loan) => {
      const client = clients.find((c) => c.id === loan.clientId);
      return {
        ...loan,
        clientName: loan.clientName || client?.name || "Cargando...",
      };
    })
    .filter((l: any) => {
      // If came from a specific client, filter by clientId
      if (targetClientId) return l.clientId === targetClientId;
      // Otherwise apply search filter
      return l.clientName?.toLowerCase()?.includes(search?.toLowerCase() || "") || false;
    });

  // Load payments when a loan details modal is opened
  const handleOpenLoanDetails = async (loan: any) => {
    setSelectedLoan(loan);
    setIsDetailsModalOpen(true);
    const q = query(
      collection(db, "payments"),
      where("loanId", "==", loan.id),
    );
    const snap = await getDocs(q);
    const payments = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a: any, b: any) => b.createdAt.localeCompare(a.createdAt));
    setLoanPayments(payments);
  };

  const handleDeleteLoan = (loan: any) => {
    showAlert({
      title: "Eliminar Préstamo",
      message: "¿Estás seguro de que deseas eliminar este préstamo? Se borrarán también todos los pagos asociados.",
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
          
          await addNotification(
            auth.currentUser?.uid || "",
            "Préstamo Eliminado",
            `Se eliminó el préstamo de ${loan.clientName}.`,
            "overdue"
          );
          
          setIsDetailsModalOpen(false);
          showAlert({ title: "¡Listo!", message: "Préstamo eliminado correctamente.", type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: "No se pudo eliminar: " + error.message, type: "error" });
        }
      },
    });
  };

  const renderLoanItem = ({ item }: { item: any }) => {
    const progress =
      ((item.totalAmount - item.balance) / item.totalAmount) * 100;

    return (
      <TouchableOpacity
        style={styles.loanCard}
        onPress={() => handleOpenLoanDetails(item)}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.clientName}>{item.clientName}</Text>
            <View style={styles.dateRow}>
              <Calendar size={12} color={colors.subtext} />
              <Text style={styles.dateText}>
                Fin: {item.endDate.split("T")[0]}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <TouchableOpacity
              style={[styles.statusBadge, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "40", borderWidth: 1 }]}
              onPress={() => {
                const pInstallments = item.schedule ? item.schedule.filter((s: any) => s.status === "paid").length : 0;
                navigation.navigate("Receipt", { 
                  loan: { ...item, paidInstallments: pInstallments }, 
                  type: "disbursement" 
                });
              }}
            >
              <FileText size={16} color={colors.primary} />
            </TouchableOpacity>
            
            <View
              style={[
                styles.statusBadge,
                item.status === "active"
                  ? styles.statusActive
                  : styles.statusPaid,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  item.status === "active"
                    ? styles.statusTextActive
                    : styles.statusTextPaid,
                ]}
              >
                {item.status === "active" ? "ACTIVO" : "PAGADO"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={styles.statValue}>
              {formatCurrency(item.totalAmount)}
            </Text>
          </View>
          <View style={[styles.statBox, styles.statBoxHighlighted]}>
            <Text style={[styles.statLabel, { color: "#00c288" }]}>Saldo</Text>
            <Text style={[styles.statValue, { color: "#00c288" }]}>
              {formatCurrency(item.balance)}
            </Text>
          </View>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressLabelRow}>
            <Text style={styles.progressLabel}>Progreso</Text>
            <Text style={styles.progressPercent}>{Math.round(progress)}%</Text>
          </View>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${progress}%` }]} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => targetClientId ? navigation.goBack() : navigation.openDrawer()}>
          <Menu size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {targetClientName ? `Préstamos: ${targetClientName}` : "Préstamos"}
        </Text>
        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setIsAddModalOpen(true)}
          >
            <FilePlus size={24} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {!targetClientId && (
      <View style={styles.searchBar}>
        <Search size={20} color={colors.subtext} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar préstamo..."
          placeholderTextColor={colors.placeholder}
          value={search}
          onChangeText={setSearch}
        />
      </View>
      )}

      <FlatList
        data={loansWithClients}
        keyExtractor={(item) => item.id}
        renderItem={renderLoanItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Wallet size={48} color="#30363d" />
            <Text style={styles.emptyText}>No hay préstamos activos</Text>
          </View>
        )}
      />

      {/* Modal Nuevo Préstamo */}
      <Modal visible={isAddModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Migrar / Préstamo</Text>
              <TouchableOpacity onPress={() => setIsAddModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

              <ScrollView 
                style={styles.modalBody} 
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <View style={[styles.inputGroup, { zIndex: 100, marginBottom: 15 }]}>
                  <Text style={styles.inputLabel}>Cliente (Escribe o Selecciona)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Nombre del cliente"
                    placeholderTextColor={colors.placeholder}
                    value={clientSearchText}
                    onChangeText={(text) => {
                      setClientSearchText(text);
                      setShowClientPicker(true);
                      setSelectedClient(null);
                    }}
                    onFocus={() => setShowClientPicker(true)}
                  />
                  
                  {showClientPicker && clientSearchText.length > 0 && (
                    <View style={styles.autocompleteContainer}>
                      {clients
                        .filter((c) => {
                          const name = c?.name || "";
                          return name.toLowerCase().includes(clientSearchText.toLowerCase());
                        })
                        .slice(0, 4)
                        .map((client) => (
                          <TouchableOpacity
                            key={client.id}
                            style={styles.autocompleteItem}
                            onPress={() => {
                              setSelectedClient(client);
                              setClientSearchText(client.name);
                              setShowClientPicker(false);
                            }}
                          >
                            <Text style={styles.autocompleteText}>{client.name}</Text>
                          </TouchableOpacity>
                        ))}
                    </View>
                  )}
                </View>

                <View style={styles.compactForm}>
                  {!selectedClient && (
                    <Animated.View entering={FadeInDown} style={{ marginBottom: 15 }}>
                      <Text style={styles.formSectionTitle}>DETALLES NUEVO CLIENTE</Text>
                      <View style={[styles.formRow, { alignItems: "center", marginBottom: 5 }]}>
                        {/* Photo Upload Box */}
                        <TouchableOpacity 
                          style={{
                            width: 48, 
                            height: 48, 
                            borderRadius: 24, 
                            backgroundColor: colors.background,
                            borderWidth: 1,
                            borderColor: clientPhotoUri ? colors.primary : colors.border,
                            justifyContent: "center",
                            alignItems: "center",
                            overflow: "hidden"
                          }}
                          onPress={handleSelectPhoto}
                        >
                          {clientPhotoUri ? (
                            <Image source={{ uri: clientPhotoUri }} style={{ width: "100%", height: "100%" }} />
                          ) : (
                            <Camera size={18} color={colors.subtext} />
                          )}
                        </TouchableOpacity>

                        <Text style={{ flex: 1, color: colors.subtext, fontSize: 12, fontWeight: "600", marginLeft: 10 }}>
                          {clientPhotoUri ? "Foto de perfil adjunta" : "Añadir foto del cliente (Opcional)"}
                        </Text>
                      </View>

                      <View style={styles.formRow}>
                        <View style={[styles.inputGroup, { flex: 1 }]}>
                          <Text style={styles.inputLabel}>DNI / Doc.</Text>
                          <TextInput
                            style={styles.compactInput}
                            placeholder="Ej: 12345678"
                            placeholderTextColor={colors.placeholder}
                            keyboardType="numeric"
                            value={clientDni}
                            onChangeText={setClientDni}
                          />
                        </View>

                        <View style={[styles.inputGroup, { flex: 1.5 }]}>
                          <Text style={styles.inputLabel}>Teléfono</Text>
                          <View style={{
                            flexDirection: "row",
                            backgroundColor: colors.background,
                            borderRadius: 14,
                            height: 48,
                            borderWidth: 1,
                            borderColor: colors.border,
                            overflow: "hidden",
                          }}>
                            <TouchableOpacity 
                              style={{
                                paddingHorizontal: 10,
                                justifyContent: "center",
                                alignItems: "center",
                                borderRightWidth: 1,
                                borderRightColor: colors.border,
                                backgroundColor: colors.border + "30"
                              }}
                              onPress={() => {
                                if (!clientPhone.startsWith(localization.code)) {
                                  setClientPhone(localization.code + " " + clientPhone.replace(/[^0-9]/g, ''));
                                }
                              }}
                            >
                              <Text style={{fontSize: 16}}>{localization.flag || "🌎"}</Text>
                            </TouchableOpacity>
                            <TextInput
                              style={{ flex: 1, color: colors.text, fontSize: 14, paddingHorizontal: 10 }}
                              placeholder="987 654..."
                              placeholderTextColor={colors.placeholder}
                              keyboardType="phone-pad"
                              value={clientPhone}
                              onChangeText={setClientPhone}
                            />
                          </View>
                        </View>
                      </View>

                      <View style={[styles.inputGroup, { marginBottom: 15, marginTop: -5 }]}>
                        <Text style={styles.inputLabel}>Dirección</Text>
                        <TextInput
                          style={styles.compactInput}
                          placeholder="Calle, Número..."
                          placeholderTextColor={colors.placeholder}
                          value={clientAddress}
                          onChangeText={setClientAddress}
                        />
                      </View>
                    </Animated.View>
                  )}

                  <Text style={styles.formSectionTitle}>DETALLES DEL PRÉSTAMO</Text>
                  <View style={styles.formRow}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Monto</Text>
                      <TextInput
                        style={styles.compactInput}
                        placeholder="0.00"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={amount}
                        onChangeText={setAmount}
                      />
                    </View>
                    <View style={[styles.inputGroup, { flex: 0.8, marginLeft: 8 }]}>
                      <Text style={styles.inputLabel}>Interés %</Text>
                      <TextInput
                        style={styles.compactInput}
                        placeholder="20"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={interest}
                        onChangeText={setInterest}
                      />
                    </View>
                    <View style={[styles.inputGroup, { flex: 0.8, marginLeft: 8 }]}>
                      <Text style={styles.inputLabel}>Cuotas</Text>
                      <TextInput
                        style={styles.compactInput}
                        placeholder="24"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={installments}
                        onChangeText={setInstallments}
                      />
                    </View>
                  </View>

                  <View style={{ marginBottom: 15, marginTop: 10 }}>
                    <Text style={styles.inputLabel}>Frecuencia de Cobro</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {(['diario', 'semanal', 'quincenal', 'mensual'] as PaymentFrequency[]).map((f) => {
                        const Icon = f === 'diario' ? Sun : f === 'semanal' ? Calendar : f === 'quincenal' ? CalendarDays : CalendarRange;
                        return (
                          <TouchableOpacity
                            key={f}
                            onPress={() => setFrequency(f)}
                            style={[
                              {
                                flex: 1,
                                height: 48,
                                borderRadius: 12,
                                backgroundColor: colors.background,
                                borderWidth: 1,
                                borderColor: colors.border,
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: 4
                              },
                              frequency === f && {
                                borderColor: colors.primary,
                                backgroundColor: colors.primary + '10'
                              }
                            ]}
                          >
                            <Icon size={16} color={frequency === f ? colors.primary : colors.subtext} />
                            <Text style={[
                              { fontSize: 9, fontWeight: '900', color: colors.subtext },
                              frequency === f && { color: colors.primary }
                            ]}>
                              {f.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <View style={[styles.formRow, { marginTop: 10 }]}>
                    <View style={[styles.inputGroup, { flex: 1.5 }]}>
                      <Text style={styles.inputLabel}>Fecha de Inicio</Text>
                      <TouchableOpacity 
                        onPress={() => setShowDatePicker(true)}
                        style={[styles.compactInput, { justifyContent: 'center', flexDirection: 'row', alignItems: 'center' }]}
                      >
                        <CalendarIcon size={16} color={colors.primary} style={{ marginRight: 8 }} />
                        <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
                          {customStartDate}
                        </Text>
                      </TouchableOpacity>
                      {showDatePicker && (
                        <DateTimePicker
                          value={datePickerValue}
                          mode="date"
                          display="default"
                          onChange={onDateChange}
                        />
                      )}
                    </View>
                    <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                      <Text style={[styles.inputLabel, { color: "#8b5cf6" }]}>Ya Pagadas</Text>
                      <TextInput
                        style={[styles.compactInput, { borderColor: "#8b5cf640" }]}
                        placeholder="0"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={paidInstallments}
                        onChangeText={setPaidInstallments}
                      />
                    </View>
                  </View>



                  {/* Dynamic Summary Card */}
                  {amount !== "" && (
                    <View style={styles.previewCard}>
                      <View style={styles.previewRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.previewLabel}>Total a Pagar</Text>
                          <Text style={[styles.previewValue, { color: colors.primary, fontSize: 22 }]}>
                            {formatCurrency((parseFloat(amount) || 0) * (1 + (parseFloat(interest) || 0) / 100))}
                          </Text>
                        </View>
                        <View style={{ flex: 1, alignItems: "flex-end" }}>
                          <Text style={styles.previewLabel}>Cuota {frequency.charAt(0).toUpperCase() + frequency.slice(1)}</Text>
                          <Text style={[styles.previewValue, { fontSize: 18 }]}>
                            {formatCurrency(((parseFloat(amount) || 0) * (1 + (parseFloat(interest) || 0) / 100)) / (parseInt(installments) || 1))}
                          </Text>
                        </View>
                      </View>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.compactSubmitBtn}
                    onPress={handleCreateLoan}
                    disabled={isSaving}
                  >
                    {isSaving ? (
                      <ActivityIndicator color={colors.onPrimary} />
                    ) : (
                      <>
                        <CheckCircle size={20} color={colors.onPrimary} />
                        <Text style={styles.compactSubmitText}>CONFIRMAR Y CREAR PRÉSTAMO</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
        </View>
      </Modal>

      {/* Modal Detalles Préstamo */}
      <Modal
        visible={isDetailsModalOpen}
        animationType="fade"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { minHeight: "60%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Detalles</Text>
              <TouchableOpacity onPress={() => setIsDetailsModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            {selectedLoan && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.detailsHeader}>
                  <Text style={styles.detailsClient}>
                    {selectedLoan.clientName}
                  </Text>
                  <View style={styles.detailsAmountRow}>
                    <DollarSign size={24} color={colors.accent} />
                    <Text style={styles.detailsAmount}>
                      {formatCurrency(selectedLoan.totalAmount)}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailsStats}>
                  <View style={styles.detailStat}>
                    <Text style={styles.detailStatLabel}>CUOTA</Text>
                    <Text style={styles.detailStatValue}>
                      {formatCurrency(selectedLoan.installmentAmount)}
                    </Text>
                  </View>
                  <View style={styles.detailStat}>
                    <Text style={styles.detailStatLabel}>CUOTAS</Text>
                    <Text style={styles.detailStatValue}>
                      {selectedLoan.installments}
                    </Text>
                  </View>
                  <View style={styles.detailStat}>
                    <Text style={styles.detailStatLabel}>SALDO</Text>
                    <Text
                      style={[styles.detailStatValue, { color: colors.danger }]}
                    >
                      {formatCurrency(selectedLoan.balance)}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.calendarFullBtn}
                  onPress={() => {
                    setIsDetailsModalOpen(false);
                    navigation.navigate("LoanCalendar", { loanId: selectedLoan.id });
                  }}
                >
                  <Calendar size={20} color={colors.onPrimary} />
                  <Text style={styles.calendarFullBtnText}>Ver Tarjeta de Control</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.calendarFullBtn, { backgroundColor: "#8b5cf6", marginTop: 10 }]}
                  onPress={() => {
                    setIsDetailsModalOpen(false);
                    navigation.navigate("Receipt", {
                      loan: {
                        ...selectedLoan,
                        remainingBalance: selectedLoan.balance,
                        paidInstallments: selectedLoan.schedule?.filter((s: any) => s.status === "paid").length || 0,
                        totalInstallments: selectedLoan.installments,
                      },
                      type: "disbursement"
                    });
                  }}
                >
                  <History size={20} color={colors.text} />
                  <Text style={[styles.calendarFullBtnText, { color: colors.text }]}>Ver Recibo de Desembolso</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.calendarFullBtn, { backgroundColor: colors.danger + "20", borderColor: colors.danger + "40", borderWidth: 1, marginTop: 10 }]}
                  onPress={() => handleDeleteLoan(selectedLoan)}
                >
                  <Trash2 size={20} color={colors.danger} />
                  <Text style={[styles.calendarFullBtnText, { color: colors.danger }]}>Eliminar Préstamo</Text>
                </TouchableOpacity>

                <View style={styles.scheduleSection}>
                  <Text style={styles.sectionTitle}>HISTORIAL DE PAGOS</Text>
                  {loanPayments.length === 0 ? (
                    <View style={styles.placeholderItem}>
                      <History size={20} color={colors.subtext} />
                      <Text style={styles.placeholderText}>
                        Sin pagos registrados aún
                      </Text>
                    </View>
                  ) : (
                    loanPayments.map((payment: any) => (
                      <View key={payment.id} style={styles.paymentItem}>
                        <History size={16} color={colors.accent} />
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text style={styles.paymentItemAmount}>
                            {formatCurrency(payment.amount)}
                          </Text>
                          <Text style={styles.paymentItemDate}>
                            {new Date(payment.createdAt).toLocaleDateString()}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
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
  modalBody: { flex: 1 },
  clientSelector: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background,
    borderRadius: 18,
    height: 58,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  selectorText: {
    color: colors.text,
    marginLeft: 10,
    fontSize: 16,
    fontWeight: "600",
  },
  pickerContainer: {
    backgroundColor: colors.background,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
    maxHeight: 200,
  },
  pickerItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pickerItemText: { color: colors.text, fontSize: 16 },
  row: { flexDirection: "row", marginBottom: 10, gap: 12 },
  inputGroup: { marginBottom: 20, flex: 1 },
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
    backgroundColor: colors.primary,
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 40,
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  submitButtonText: { color: colors.background, fontSize: 18, fontWeight: "900" },
  detailsHeader: { alignItems: "center", marginBottom: 30 },
  detailsClient: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 10,
    letterSpacing: -1,
  },
  detailsAmountRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  detailsAmount: { color: colors.primary, fontSize: 34, fontWeight: "900" },
  detailsStats: { flexDirection: "row", gap: 12, marginBottom: 30 },
  detailStat: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 18,
    borderRadius: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  detailStatLabel: {
    color: colors.subtext,
    fontSize: 10,
    fontWeight: "800",
    marginBottom: 5,
  },
  detailStatValue: { color: colors.text, fontSize: 13, fontWeight: "800", marginTop: 4 },
  previewCard: {
    backgroundColor: colors.background,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.primary + "30",
    marginBottom: 20,
  },
  previewTitle: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 15,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  previewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  previewLabel: {
    color: colors.subtext,
    fontSize: 13,
    fontWeight: "600",
  },
  previewValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  previewDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 12,
  },

  autocompleteContainer: { position: "absolute", top: 80, left: 0, right: 0, backgroundColor: colors.border, borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: "hidden", zIndex: 999 },
  autocompleteItem: { padding: 15, borderBottomWidth: 1, borderBottomColor: colors.border },
  autocompleteText: { color: colors.text, fontSize: 16 },
  scheduleSection: { marginTop: 10 },
  sectionTitle: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 15,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  placeholderItem: { alignItems: "center", padding: 40, gap: 10 },
  placeholderText: { color: colors.subtext, fontSize: 14, textAlign: "center" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    marginHorizontal: 20,
    paddingHorizontal: 15,
    borderRadius: 18,
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, color: colors.text, fontSize: 16 },
  listContent: { paddingHorizontal: 20, paddingBottom: 20 },
  loanCard: {
    backgroundColor: colors.card,
    padding: 20,
    borderRadius: 28,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  clientName: {
    fontSize: 18,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.5,
  },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  dateText: { color: colors.subtext, fontSize: 12, fontWeight: "600" },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusActive: { backgroundColor: colors.primary + "15", borderWidth: 1, borderColor: colors.primary + "40" },
  statusPaid: { backgroundColor: "#10b98115", borderWidth: 1, borderColor: "#10b98140" },
  statusText: { fontSize: 10, fontWeight: "900" },
  statusTextActive: { color: colors.primary },
  statusTextPaid: { color: "#10b981" },

  statsContainer: { flexDirection: "row", gap: 12, marginBottom: 20 },
  statBox: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statBoxHighlighted: { backgroundColor: colors.primary + "10", borderColor: colors.primary + "40" },
  statLabel: {
    fontSize: 9,
    color: colors.subtext,
    fontWeight: "800",
    textTransform: "uppercase",
    marginBottom: 2,
  },
  statValue: { fontSize: 15, fontWeight: "900", color: colors.text },

  progressSection: {},
  progressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  progressLabel: { fontSize: 11, color: colors.subtext, fontWeight: "700" },
  progressPercent: { fontSize: 11, color: colors.primary, fontWeight: "900" },
  progressBarBg: {
    height: 8,
    backgroundColor: colors.background,
    borderRadius: 4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 4,
  },

  emptyContainer: { alignItems: "center", marginTop: 100 },
  emptyText: {
    color: colors.subtext,
    marginTop: 10,
    fontSize: 16,
    fontWeight: "500",
  },
  paymentItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background,
    padding: 15,
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  paymentItemAmount: { color: colors.text, fontSize: 15, fontWeight: "800" },
  paymentItemDate: { color: colors.subtext, fontSize: 11, marginTop: 2 },
  calendarFullBtn: {
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 55,
    borderRadius: 18,
    marginTop: 20,
    gap: 10,
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  calendarFullBtnText: {
    color: colors.background,
    fontSize: 16,
    fontWeight: "900",
  },
  // Compact Form Styles
  compactForm: { gap: 15 },
  formRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  compactInput: {
    backgroundColor: colors.background,
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  compactLocationBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#00c28830",
    gap: 8,
  },
  locationBtnActive: {
    backgroundColor: "#00c28820",
    borderColor: colors.success,
  },
  formSectionTitle: {
    color: colors.subtext,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 5,
  },
  compactSubmitBtn: {
    backgroundColor: colors.primary,
    height: 55,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
    gap: 10,
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  compactSubmitText: {
    color: colors.background,
    fontSize: 14,
    fontWeight: "900",
  },
  newClientFields: {
    backgroundColor: "#161b2230",
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 5,
  },
});
