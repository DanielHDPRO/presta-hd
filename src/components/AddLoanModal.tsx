import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Platform,
} from "react-native";
import {
  X,
  User,
  Phone,
  MapPin,
  CheckCircle,
  Calendar as CalendarIcon,
  Sun,
  Calendar,
  CalendarDays,
  CalendarRange,
  Banknote,
  Search,
  ShieldCheck,
  Camera,
} from "lucide-react-native";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { useAlert } from "../contexts/AlertContext";
import { db, auth, storage } from "../firebase";
import { LoanService } from "../services/LoanService";
import { addNotification } from "../services/NotificationService";
import DateTimePicker from "@react-native-community/datetimepicker";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as ImagePicker from "expo-image-picker";
import { Image } from "react-native";
import { getLocalISODate } from "../utils/dateUtils";

type PaymentFrequency = "diario" | "semanal" | "quincenal" | "mensual";

interface AddLoanModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: (newLoan: any) => void;
  initialClient?: any;
}

export const AddLoanModal: React.FC<AddLoanModalProps> = ({ visible, onClose, onSuccess, initialClient }) => {
  const { colors, theme } = useTheme();
  const { profile } = useAuth();
  const { showAlert } = useAlert();

  const [isSaving, setIsSaving] = useState(false);
  const [clients, setClients] = useState<any[]>([]);
  const [clientSearchText, setClientSearchText] = useState("");
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [selectedClient, setSelectedClient] = useState<any | null>(null);

  // Form States
  const [amount, setAmount] = useState("");
  const [interest, setInterest] = useState("20");
  const [installments, setInstallments] = useState("24");
  const [paidInstallments, setPaidInstallments] = useState("");
  const [frequency, setFrequency] = useState<PaymentFrequency>("diario");
  const [includeSundays, setIncludeSundays] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(getLocalISODate());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerValue, setDatePickerValue] = useState(new Date());

  // New Client States
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientDni, setClientDni] = useState("");
  const [clientPhoto, setClientPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      if (initialClient) {
        const names = initialClient.name.split(" ");
        setFirstName(names[0] || "");
        setLastName(names.slice(1).join(" ") || "");
      } else {
        resetForm();
      }
    }
  }, [visible, initialClient]);

  // Suggest paid count based on date, but allow manual override
  useEffect(() => {
    // Recalculate suggested paid installments whenever date, installments, frequency or Sundays change
    if (visible && customStartDate) {
      const date = new Date(customStartDate + "T12:00:00");
      const paid = LoanService.calculatePaidFromDate(date, parseInt(installments) || 24, frequency, includeSundays);
      setPaidInstallments(paid.toString());
    }
  }, [customStartDate, installments, frequency, includeSundays, visible]);

  // Dynamic Defaults for Installments based on Frequency
  const updateFrequency = (f: PaymentFrequency) => {
    setFrequency(f);
    // Only update installments if user hasn't changed them or they are at old defaults
    const isAtDefault = installments === "" || installments === "24" || installments === "10" || installments === "4" || installments === "3" || installments === "2" || installments === "1";
    if (isAtDefault) {
      if (f === "diario") setInstallments("24");
      else if (f === "semanal") setInstallments("3");
      else if (f === "quincenal") setInstallments("2");
      else if (f === "mensual") setInstallments("1");
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDatePickerValue(selectedDate);
      // Use YYYY-MM-DD local format
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      
      setCustomStartDate(dateStr);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.3,
      base64: true,
    });

    if (!result.canceled) {
      // Use Base64 to avoid Firebase Storage Permission issues and keep it "Local-First"
      const base64 = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setClientPhoto(base64);
    }
  };

  const uploadImage = async (uri: string, clientId: string) => {
    // Already in base64 format, just return it
    return uri;
  };

  const resetForm = () => {
    setAmount("");
    setInterest("20");
    setInstallments("24");
    setPaidInstallments("");
    setFrequency("diario");
    setCustomStartDate(getLocalISODate());
    setDatePickerValue(new Date());
    setFirstName("");
    setLastName("");
    setClientPhone("");
    setClientAddress("");
    setClientDni("");
  };

  const handleFinalizeLoan = async () => {
    if (!amount || !installments || !firstName) {
      showAlert({ title: "Atención", message: "Por favor completa el nombre y los datos del préstamo.", type: "warning" });
      return;
    }

    try {
      setIsSaving(true);
      const targetUid = (profile?.ownerId || auth.currentUser?.uid) || "";
      const createdBy = auth.currentUser?.uid || "";
      const fullName = `${firstName} ${lastName}`.trim();

      // 1. Handle client entry (Create if new, use existing if provided)
      let clientId = initialClient?.id;
      let photoURL = initialClient?.photoURL || "";

      if (!clientId) {
        const clientRef = await db.collection("clients").add({
          name: fullName,
          phone: clientPhone || "",
          address: clientAddress || "",
          dni: clientDni || "",
          ownerId: targetUid,
          createdAt: new Date().toISOString(),
          status: "active",
          balance: 0,
          totalLoaned: 0,
          photoURL: "",
        });
        clientId = clientRef.id;
      } else {
        // Update existing client basic info
        await db.collection("clients").doc(clientId).update({
          name: fullName,
          phone: clientPhone || "",
          address: clientAddress || "",
          dni: clientDni || "",
        });
      }

      // Handle Photo Upload if selected
      if (clientPhoto && clientId) {
        const uploadedURL = await uploadImage(clientPhoto, clientId);
        if (uploadedURL) {
          photoURL = uploadedURL;
          await db.collection("clients").doc(clientId).update({ photoURL });
        }
      }

      // 2. Generate Schedule
      const totalAmount = parseFloat(amount) * (1 + (parseFloat(interest) || 20) / 100);
      const instAmt = totalAmount / (parseInt(installments) || 1);
      const startDate = new Date(customStartDate + "T12:00:00");
      const paidCount = parseInt(paidInstallments) || 0;
      const schedule = LoanService.generateSchedule(startDate, parseInt(installments) || 24, frequency, instAmt, paidCount, includeSundays);

      // 3. Calculate current balance
      let currentBalance = totalAmount;
      if (paidCount > 0) {
        const paidAmount = schedule
          .filter(s => s.status === "paid")
          .reduce((sum, s) => sum + s.amount, 0);
        currentBalance = Math.max(0, totalAmount - paidAmount);
      }

      // 4. Create Loan Document
      const loanData = {
        clientId,
        clientName: fullName || "Sin Nombre",
        amount: parseFloat(amount) || 0,
        interest: parseFloat(interest) || 20,
        installments: parseInt(installments) || 1,
        installmentAmount: instAmt,
        totalAmount: totalAmount || 0,
        balance: currentBalance || 0,
        frequency: frequency || "diario",
        includeSundays, // Save preference
        startDate: customStartDate || getLocalISODate(),
        createdAt: new Date().toISOString(),
        ownerId: targetUid || "",
        createdBy: createdBy || "",
        schedule: schedule || [],
        status: (currentBalance || 0) <= 0 ? "paid" : "active",
        clientPhone: clientPhone || "",
        photoURL: photoURL || "",
      };

      const loanRef = await db.collection("loans").add(loanData);
      
      // 4.5 Generate payment records for pre-paid installments
      if (paidCount > 0) {
        const batch = db.batch();
        const paidItems = schedule.filter((s: any) => s.status === "paid");
        paidItems.forEach((item: any) => {
          const paymentId = `INIT-${loanRef.id}-${item.day}-${new Date().getTime()}`;
          const paymentRef = db.collection("payments").doc(paymentId);
          batch.set(paymentRef, {
            id: paymentId,
            loanId: loanRef.id,
            clientId: clientId,
            clientName: fullName || "Sin Nombre",
            amount: item.amount,
            date: getLocalISODate(), // Register as today's income for cash close
            method: "yape",
            createdAt: new Date().toISOString(),
            ownerId: targetUid || "",
            isInitialPrepaid: true
          });
        });
        await batch.commit();
      }
      
      // 5. Update Client totals
      await db.collection("clients").doc(clientId).update({
        balance: currentBalance,
        totalLoaned: totalAmount,
        lastLoanDate: new Date().toISOString(),
      });

      addNotification(createdBy, "Nuevo Préstamo", `Préstamo de S/ ${amount} para ${fullName}`, "new_client").catch(() => {});
      
      onSuccess({ id: loanRef.id, ...loanData });
      resetForm();
      onClose();
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const formatCurrency = (val: number) => `S/. ${val.toFixed(2)}`;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.dragHandle} />
          <View style={styles.modalHeader}>
            <View>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Nuevo Préstamo</Text>
              <Text style={[styles.modalSubtitle, { color: colors.subtext }]}>Completa los datos del cliente y préstamo</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.cardElevated, borderColor: colors.border }]}>
              <X size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Avatar Picker */}
            <View style={styles.avatarPickerContainer}>
              <TouchableOpacity onPress={pickImage} style={[styles.avatarPicker, { backgroundColor: colors.background, borderColor: colors.primary + "40" }]}>
                {clientPhoto || initialClient?.photoURL ? (
                  <Image source={{ uri: clientPhoto || initialClient.photoURL }} style={styles.pickerImage} />
                ) : (
                  <View style={styles.pickerPlaceholder}>
                    <User size={40} color={colors.subtext} />
                    <View style={[styles.cameraBadge, { backgroundColor: colors.primary }]}>
                      <Camera size={14} color="white" />
                    </View>
                  </View>
                )}
              </TouchableOpacity>
              <Text style={[styles.avatarPickerLabel, { color: colors.subtext }]}>
                {clientPhoto || initialClient?.photoURL ? "Cambiar Foto" : "Agregar Foto"}
              </Text>
            </View>

            {/* Client Info */}
            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Nombre</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <User size={20} color={colors.subtext} style={{ marginLeft: 15 }} />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="Ej. Juan"
                    placeholderTextColor={colors.placeholder}
                    value={firstName}
                    onChangeText={setFirstName}
                  />
                </View>
              </View>
              <View style={[styles.inputGroup, { flex: 1, marginLeft: 10 }]}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Apellido</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="Ej. Pérez"
                    placeholderTextColor={colors.placeholder}
                    value={lastName}
                    onChangeText={setLastName}
                  />
                </View>
              </View>
            </View>

            <Animated.View entering={FadeInDown} style={[styles.newClientBox, { backgroundColor: colors.background + "40", borderColor: colors.border }]}>
                <View style={styles.row}>
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={[styles.inputLabel, { color: colors.subtext }]}>DNI</Text>
                    <TextInput
                      style={[styles.compactInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                      placeholder="1234..."
                      placeholderTextColor={colors.placeholder}
                      keyboardType="numeric"
                      value={clientDni}
                      onChangeText={setClientDni}
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 1.5, marginLeft: 10 }]}>
                    <Text style={[styles.inputLabel, { color: colors.subtext }]}>Teléfono</Text>
                    <TextInput
                      style={[styles.compactInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                      placeholder="987..."
                      placeholderTextColor={colors.placeholder}
                      keyboardType="phone-pad"
                      value={clientPhone}
                      onChangeText={setClientPhone}
                    />
                  </View>
                </View>
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: colors.subtext }]}>Dirección</Text>
                  <TextInput
                    style={[styles.compactInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                    placeholder="Calle, Número..."
                    placeholderTextColor={colors.placeholder}
                    value={clientAddress}
                    onChangeText={setClientAddress}
                  />
                </View>
            </Animated.View>

            {/* Loan Details */}
            <Text style={[styles.sectionTitle, { color: colors.subtext }]}>DETALLES DEL PRÉSTAMO</Text>
            
            {/* Frequency & Sunday Toggle Row */}
            <View style={{ marginBottom: 20 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                 <Text style={[styles.inputLabel, { color: colors.subtext, marginBottom: 0 }]}>Frecuencia de Cobro</Text>
                 <TouchableOpacity 
                   onPress={() => setIncludeSundays(!includeSundays)}
                   style={[
                     styles.sundayToggle, 
                     { borderColor: !includeSundays ? colors.success : colors.border, backgroundColor: !includeSundays ? colors.success + "15" : colors.background }
                   ]}
                 >
                   <Sun size={12} color={!includeSundays ? colors.success : colors.subtext} />
                   <Text style={[styles.sundayText, { color: !includeSundays ? colors.success : colors.subtext }]}>
                     {!includeSundays ? "DOMINGOS LIBRES" : "COBRAR DOMINGOS"}
                   </Text>
                 </TouchableOpacity>
              </View>
              <View style={styles.frequencyRow}>
                {(['diario', 'semanal', 'quincenal', 'mensual'] as PaymentFrequency[]).map(f => (
                  <TouchableOpacity
                    key={f}
                    onPress={() => updateFrequency(f)}
                    style={[
                      styles.freqBtn,
                      { backgroundColor: colors.background, borderColor: colors.border },
                      frequency === f && { borderColor: colors.primary, backgroundColor: colors.primary + "10" }
                    ]}
                  >
                    <Text style={[styles.freqText, { color: colors.subtext }, frequency === f && { color: colors.primary }]}>{f.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Monto</Text>
                <TextInput
                  style={[styles.compactInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                  placeholder="0.00"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 0.8, marginLeft: 10 }]}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Interés %</Text>
                <TextInput
                  style={[styles.compactInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                  placeholder="20"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="numeric"
                  value={interest}
                  onChangeText={setInterest}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 0.8, marginLeft: 10 }]}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Cuotas</Text>
                <TextInput
                  style={[styles.compactInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                  placeholder="24"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="numeric"
                  value={installments}
                  onChangeText={setInstallments}
                />
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1.5 }]}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Fecha de Inicio</Text>
                <TouchableOpacity onPress={() => setShowDatePicker(true)} style={[styles.compactInput, { backgroundColor: colors.background, borderColor: colors.border, justifyContent: 'center' }]}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{customStartDate}</Text>
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker value={datePickerValue} mode="date" display="default" onChange={onDateChange} />
                )}
              </View>
              <View style={[styles.inputGroup, { flex: 1, marginLeft: 10 }]}>
                <Text style={[styles.inputLabel, { color: "#8b5cf6" }]}>Ya Pagadas</Text>
                <TextInput
                  style={[styles.compactInput, { backgroundColor: colors.background, borderColor: "#8b5cf640", color: colors.text }]}
                  placeholder="0"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="numeric"
                  value={paidInstallments}
                  onChangeText={setPaidInstallments}
                />
              </View>
            </View>

            {/* Summary */}
            {amount !== "" && (
              <View style={[styles.summaryCard, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "20" }]}>
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: colors.subtext }]}>Monto Total a Cobrar</Text>
                  <Text style={[styles.summaryValue, { color: colors.primary }]}>{formatCurrency(parseFloat(amount) * (1 + (parseFloat(interest) || 20) / 100))}</Text>
                </View>
                <View style={[styles.summaryRow, { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.primary + "10" }]}>
                   <Text style={[styles.summaryLabel, { color: colors.subtext }]}>Cuota {frequency.toUpperCase()}</Text>
                   <Text style={[styles.summaryValue, { color: colors.text }]}>
                     {formatCurrency((parseFloat(amount) * (1 + (parseFloat(interest) || 20) / 100)) / (parseInt(installments) || 1))}
                   </Text>
                </View>
                <View style={styles.summaryRow}>
                   <Text style={[styles.summaryLabel, { color: colors.subtext, fontSize: 11 }]}>Inicio de Cobro</Text>
                   <Text style={[styles.summaryValue, { color: colors.primary, fontSize: 13 }]}>
                     {(() => {
                        try {
                          const sd = new Date(customStartDate + "T12:00:00");
                          const sched = LoanService.generateSchedule(sd, 1, frequency, 0, 0, includeSundays);
                          return sched[0]?.date || customStartDate;
                        } catch(e) { return customStartDate; }
                     })()}
                   </Text>
                </View>
                {parseInt(paidInstallments) > 0 && (
                  <View style={[styles.summaryRow, { marginTop: 4 }]}>
                    <Text style={[styles.summaryLabel, { color: colors.warning, fontSize: 11 }]}>Saldo a Cobrar hoy</Text>
                    <Text style={[styles.summaryValue, { color: colors.warning, fontSize: 13 }]}>
                      {formatCurrency(
                        (parseFloat(amount) * (1 + (parseFloat(interest) || 20) / 100)) - 
                        ((parseFloat(amount) * (1 + (parseFloat(interest) || 20) / 100)) / (parseInt(installments) || 1)) * parseInt(paidInstallments)
                      )}
                    </Text>
                  </View>
                )}
              </View>
            )}

            <TouchableOpacity 
              style={[styles.submitBtn, { backgroundColor: colors.primary, shadowColor: colors.primary }]} 
              onPress={handleFinalizeLoan} 
              disabled={isSaving}
            >
              {isSaving 
                ? <ActivityIndicator color="white" size="large" /> 
                : <Text style={styles.submitBtnText}>✦ REGISTRAR PRÉSTAMO</Text>
              }
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: { 
    flex: 1, 
    backgroundColor: "rgba(0,0,0,0.88)", 
    justifyContent: "flex-end" 
  },
  modalContent: { 
    borderTopLeftRadius: 42, 
    borderTopRightRadius: 42, 
    minHeight: "88%", 
    maxHeight: "93%", 
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: 0,
    borderWidth: 1.5, 
    flex: 0 
  },
  dragHandle: {
    width: 48,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignSelf: "center",
    marginBottom: 20,
  },
  modalHeader: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    marginBottom: 24,
  },
  modalTitle: { fontSize: 26, fontWeight: "900", letterSpacing: -1.2 },
  modalSubtitle: { fontSize: 13, fontWeight: "600", marginTop: 2, opacity: 0.6 },
  closeBtn: { 
    width: 42, 
    height: 42, 
    borderRadius: 21, 
    justifyContent: "center", 
    alignItems: "center",
    borderWidth: 1,
  },
  avatarPickerContainer: {
    alignItems: "center",
    marginBottom: 24,
  },
  avatarPicker: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  pickerImage: {
    width: "100%",
    height: "100%",
  },
  pickerPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  cameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#0b0e14",
  },
  avatarPickerLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 8,
  },
  modalBody: { flex: 1 },
  inputGroup: { marginBottom: 18 },
  inputLabel: { 
    fontSize: 11, 
    fontWeight: "900", 
    marginBottom: 8, 
    textTransform: "uppercase", 
    letterSpacing: 1.5 
  },
  inputContainer: { 
    flexDirection: "row", 
    alignItems: "center", 
    borderRadius: 18, 
    height: 56, 
    borderWidth: 1.5,
  },
  input: { flex: 1, height: "100%", paddingHorizontal: 14, fontSize: 16, fontWeight: "700" },
  autocomplete: { borderRadius: 18, marginTop: 6, borderWidth: 1, overflow: 'hidden' },
  autocompleteItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  autocompleteText: { fontSize: 15, fontWeight: '700' },
  newClientBox: { 
    padding: 18, 
    borderRadius: 24, 
    borderWidth: 1.5, 
    marginBottom: 18, 
    borderStyle: 'dashed',
  },
  row: { flexDirection: "row", marginBottom: 12 },
  compactInput: { 
    borderRadius: 16, 
    height: 52, 
    paddingHorizontal: 16, 
    borderWidth: 1.5, 
    fontSize: 15,
    fontWeight: "700",
  },
  sectionTitle: { 
    fontSize: 12, 
    fontWeight: "900", 
    letterSpacing: 2, 
    marginTop: 8,
    marginBottom: 14,
  },
  frequencyRow: { flexDirection: "row", gap: 10 },
  freqBtn: { 
    flex: 1, 
    height: 46, 
    borderRadius: 14, 
    borderWidth: 1.5, 
    justifyContent: "center", 
    alignItems: "center" 
  },
  freqText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  sundayToggle: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 8, 
    paddingHorizontal: 14, 
    paddingVertical: 8, 
    borderRadius: 12, 
    borderWidth: 1.5,
  },
  sundayText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  summaryCard: { 
    padding: 20, 
    borderRadius: 26, 
    borderWidth: 1.5, 
    marginBottom: 20,
  },
  summaryRow: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    marginBottom: 8 
  },
  summaryLabel: { fontSize: 13, fontWeight: "700" },
  summaryValue: { fontSize: 17, fontWeight: "900", letterSpacing: -0.5 },
  submitBtn: { 
    height: 68, 
    borderRadius: 24, 
    justifyContent: "center", 
    alignItems: "center", 
    marginTop: 12, 
    marginBottom: 36,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  submitBtnText: { color: "white", fontSize: 17, fontWeight: "900", letterSpacing: 1 },
});
