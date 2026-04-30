import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Dimensions,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  Linking,
  DeviceEventEmitter,
  Image,
} from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  UserPlus,
  Search,
  Phone,
  MessageCircle,
  MoreVertical,
  Menu,
  ShieldCheck,
  Calendar,
  FileText,
  X,
  Trash2,
  PlusCircle,
  ClipboardList,
  Pencil,
  PhoneCall,
  CheckCircle,
  Camera,
  Settings,
  Sun,
  CalendarDays,
  CalendarRange,
  Clock,
} from "lucide-react-native";
import * as Location from "expo-location";
import { LoanService, PaymentFrequency } from "../services/LoanService";
import { db, auth, storage } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  getDoc,
} from "@react-native-firebase/firestore";
// LinearGradient removed for stability
import Animated, { ZoomIn, FadeInDown, FadeInRight, LinearTransition } from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Star, ArrowRight } from "lucide-react-native";
import { useAlert } from "../contexts/AlertContext";
import { addNotification } from "../services/NotificationService";
import * as ImagePicker from "expo-image-picker";

export const ClientsScreen = ({ navigation, route }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [localization, setLocalization] = useState({ code: "+51", currency: "S/.", flag: "🇵🇪" });
  const [clients, setClients] = useState<any[]>([]);
  const [clientBalances, setClientBalances] = useState<Record<string, number>>({});
  const [activeTab, setActiveTab] = useState<"ACTIVOS" | "ANTIGUOS">("ACTIVOS");
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAreaCode, setNewAreaCode] = useState(localization.code);
  const [newPhone, setNewPhone] = useState("");
  const [newDni, setNewDni] = useState("");
  const [newPhotoUri, setNewPhotoUri] = useState<string | null>(null);

  const [newAddress, setNewAddress] = useState("");
  const [newCoords, setNewCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [search, setSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  // 3-dot Action Sheet
  const [actionClient, setActionClient] = useState<any | null>(null);
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);


  // Edit Client Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPhotoUri, setEditPhotoUri] = useState<string | null>(null);
  const [editLoanDate, setEditLoanDate] = useState<Date>(new Date());
  const [editLoanBalance, setEditLoanBalance] = useState("");
  const [showLoanDatePicker, setShowLoanDatePicker] = useState(false);
  const [hasActiveLoanToEdit, setHasActiveLoanToEdit] = useState(false);
  const [isEditSaving, setIsEditSaving] = useState(false);
  const [editDni, setEditDni] = useState("");
  const [editLoanAmount, setEditLoanAmount] = useState("");
  const [editLoanInterest, setEditLoanInterest] = useState("");
  const [editLoanInstallments, setEditLoanInstallments] = useState("");
  const [editLoanFrequency, setEditLoanFrequency] = useState<PaymentFrequency>("diario");

  // Routes System
  const [routes, setRoutes] = useState<any[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState("general");
  const [showRoutePicker, setShowRoutePicker] = useState(false);

  // Loan start dates per client
  const [clientLoanDates, setClientLoanDates] = useState<Record<string, string>>({});
  const [clientActiveLoanIds, setClientActiveLoanIds] = useState<Record<string, string>>({});
  const [clientStatuses, setClientStatuses] = useState<Record<string, "overdue" | "pending_today" | "up_to_date">>({});

  // Welcome Guide State
  const [showWelcomeGuide, setShowWelcomeGuide] = useState(false);
  const [guideStep, setGuideStep] = useState(0);

  useEffect(() => {
    const checkFirstTime = async () => {
      try {
        const hasSeen = await AsyncStorage.getItem("hasSeenWelcomeGuide");
        if (!hasSeen) {
          setShowWelcomeGuide(true);
        }
      } catch (error) {
        console.log("Error checking welcome guide status", error);
      }
    };
    checkFirstTime();
  }, []);

  useEffect(() => {
    if (route?.params?.openAdd) {
      setIsModalOpen(true);
      navigation.setParams({ openAdd: undefined });
    }
  }, [route?.params?.openAdd]);

  const finishGuide = async () => {
    setShowWelcomeGuide(false);
    try {
      await AsyncStorage.setItem("hasSeenWelcomeGuide", "true");
    } catch (error) {
      console.log("Error setting welcome guide status", error);
    }
  };

  // Localization logic

  useEffect(() => {
    const loadLocalization = async () => {
      const saved = await AsyncStorage.getItem("userCountry");
      if (saved) {
        const parsed = JSON.parse(saved);
        setLocalization({ code: parsed.code, currency: parsed.currency, flag: parsed.flag });
      }
    };
    loadLocalization();

    const sub = DeviceEventEmitter.addListener("updateLocalization", loadLocalization);
    return () => sub.remove();
  }, []);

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
      setNewPhotoUri(result.assets[0].uri);
    }
  };

  const handleAddClient = async () => {
    if (!newName.trim()) {
      showAlert({ title: "Error", message: "El nombre es obligatorio", type: "error" });
      return;
    }
    setIsSaving(true);
    try {
      const uid = auth.currentUser?.uid;
      const ownerId = profile?.ownerId || uid;
      const clientId = Math.random().toString(36).substring(7);
      // Autocompletar código de área si falta
      let fullPhone = newPhone.trim();
      if (fullPhone && !fullPhone.startsWith("+")) {
        // Si empieza con 9 y tiene 9 dígitos, es un celular local de Perú
        const onlyDigits = fullPhone.replace(/[^0-9]/g, "");
        if (onlyDigits.length === 9 && onlyDigits.startsWith("9")) {
          fullPhone = (localization.code || "+51") + onlyDigits;
        } else {
          fullPhone = (localization.code || "+51") + onlyDigits;
        }
      }

      let uploadedPhotoUrl = "";
      if (newPhotoUri) {
        try {
          const fileName = newPhotoUri.substring(newPhotoUri.lastIndexOf('/') + 1);
          const reference = storage.ref(`clients/${clientId}/${fileName}`);
          await reference.putFile(newPhotoUri);
          uploadedPhotoUrl = await reference.getDownloadURL();
        } catch (imgError) {
          console.log("Error uploading image:", imgError);
          // Opcional: mostrar alerta de que la foto no se subió
        }
      }

      const newClient = {
        id: clientId,
        name: newName,
        dni: newDni.trim(),
        phone: fullPhone,
        address: newAddress,
        photoURL: uploadedPhotoUrl,
        ownerId: profile?.ownerId || uid,
        createdBy: uid,
        createdAt: new Date().toISOString(),
        date: (() => {
          const today = new Date();
          const day = String(today.getDate()).padStart(2, '0');
          const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
          const month = months[today.getMonth()];
          const year = today.getFullYear();
          return `${day} ${month}. ${year}`;
        })(),
        balance: 0,
        routeId: selectedRouteId || "general",
      };

      const today = new Date();
      const day = String(today.getDate()).padStart(2, '0');
      const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
      const month = months[today.getMonth()];
      const year = today.getFullYear();
      const dateStr = `${day} ${month}. ${year}`;

      await addNotification(ownerId, {
        title: "Nuevo Cliente",
        message: `${newName} ha sido registrado exitosamente.`,
        type: "success",
        date: dateStr,
      });

      await setDoc(doc(db, "clients", clientId), newClient);
      showAlert({ title: "¡Éxito!", message: "Cliente agregado correctamente", type: "success" });
      setIsModalOpen(false);
      setNewName("");
      setNewPhone("");
      setNewDni("");
      setNewAddress("");
      setNewPhotoUri(null);
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };


  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    if (route?.params?.openAdd) {
      setIsModalOpen(true);
      navigation.setParams({ openAdd: undefined });
    }

    const targetUid = profile?.ownerId || uid;
    const isCollector = profile?.role === "collector";
    
    // Listen to Clients - Robust query
    const q = isCollector
      ? query(
          collection(db, "clients"),
          where("ownerId", "==", targetUid),
          where("createdBy", "==", uid),
        )
      : query(collection(db, "clients"), where("ownerId", "==", targetUid));

    const unsubscribe = onSnapshot(q, (snap) => {
      console.log(`[ClientsScreen] Retrieved ${snap.docs.length} clients for UID: ${uid}`);
      const firestoreClients = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setClients(firestoreClients);
      setLoading(false);
    }, (error) => {
      console.error("[ClientsScreen] Firestore Error:", error);
      showAlert({ title: "Error de Conexión", message: "No se pudieron cargar los clientes: " + error.message, type: "error" });
      setLoading(false);
    });

    // INCLUSIVE SYNC: Collectors see ALL loans of THEIR clients
    const qLoans = query(
      collection(db, "loans"),
      where("ownerId", "==", targetUid)
    );
    
    const unsubLoans = onSnapshot(qLoans, (snap) => {
      const balanceMap: Record<string, number> = {};
      const dateMap: Record<string, string> = {};
      const loanIdMap: Record<string, string> = {};
      const statusMap: Record<string, any> = {};
      const today = new Date().toISOString().split("T")[0];

      snap.docs.forEach((doc) => {
        try {
          const loan = doc.data();
          // FORCED STANDARDIZATION: Trim and stringify clientId to ensure perfect matching
          const rawClientId = loan.clientId;
          if (!rawClientId) return;
          const clientId = String(rawClientId).trim();

          if (loan.status !== "paid" && loan.status !== "cancelled") {
            const balance = Number(loan.balance || 0);
            balanceMap[clientId] = (balanceMap[clientId] || 0) + balance;
            
            // Lightweight Semaphore Logic
            let currentStatus = statusMap[clientId] || "up_to_date";
            
            // Defensive check for schedule array
            if (Array.isArray(loan.schedule)) {
              const hasOverdue = loan.schedule.some((s: any) => 
                s.status === "overdue" || (s.status === "pending" && s.date && s.date < today)
              );
              if (hasOverdue) {
                currentStatus = "overdue";
              } else {
                const hasToday = loan.schedule.some((s: any) => 
                  s.date === today && s.status === "pending"
                );
                if (hasToday && currentStatus !== "overdue") {
                  currentStatus = "pending_today";
                }
              }
            }
            statusMap[clientId] = currentStatus;

            // Ensure we have a reference to the latest loan for editing, even if it's missing a date
            if (!loanIdMap[clientId] || (loan.startDate && (!dateMap[clientId] || loan.startDate > dateMap[clientId]))) {
              dateMap[clientId] = loan.startDate || "";
              loanIdMap[clientId] = doc.id;
            }
          }
        } catch (err) {
          console.error("[ClientsScreen] Error processing loan doc:", doc.id, err);
        }
      });

      setClientBalances(balanceMap);
      setClientLoanDates(dateMap);
      setClientActiveLoanIds(loanIdMap);
      setClientStatuses(statusMap);
    }, (error) => {
      console.error("[ClientsScreen] Loan Sync Error:", error);
    });

    // Load Routes
    const qRoutes = query(collection(db, "routes"), where("ownerId", "==", targetUid));
    const unsubRoutes = onSnapshot(qRoutes, (snap) => {
      const firestoreRoutes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (firestoreRoutes.length === 0) {
        // Create default route if none exists
        const defaultRoute = { 
          id: "general", 
          name: "Ruta General", 
          ownerId: targetUid 
        };
        setDoc(doc(db, "routes", "general"), defaultRoute);
        setRoutes([defaultRoute]);
      } else {
        setRoutes(firestoreRoutes);
      }
    });

    return () => {
      unsubscribe();
      unsubLoans();
      unsubRoutes();
    };
  }, [profile?.ownerId]);

  // Derived stats from real data
  const isClientActive = (c: any) => {
    // 1. If they owe money, they are active
    if ((clientBalances[c.id] ?? 0) > 0) return true;
    
    // 2. If their status is explicitly ACTIVO, show them
    if (c.status === "ACTIVO") return true;

    // 3. Default fallback for newly created
    if (c.createdAt) {
      const createdDate = new Date(c.createdAt);
      const diffDays = (Date.now() - createdDate.getTime()) / (1000 * 3600 * 24);
      if (diffDays < 30) return true; // Extended to 30 days
    }
    
    return false;
  };

  const activeClients = clients.filter(isClientActive);
  const oldClients = clients.filter(c => !isClientActive(c));
  
  // FIXED: Search now looks through ALL clients regardless of tab
  const filteredClients = clients.filter((c) => {
    const name = c?.name || "";
    return name.toLowerCase().includes(search.toLowerCase());
  });
  
  // If searching, show all matches. If not, respect tabs.
  const displayedClients = search.trim().length > 0 
    ? filteredClients 
    : (activeTab === "ACTIVOS" ? activeClients : oldClients);

  // Robust balance calculation: Only sum balances for clients that actually exist in our list
  const totalBalance = Object.keys(clientBalances).reduce((sum, clientId) => {
    const exists = clients.some(c => c.id === clientId);
    if (!exists) return sum;
    return sum + (clientBalances[clientId] || 0);
  }, 0);

  const openActionSheet = (client: any) => {
    setActionClient(client);
    setIsActionSheetOpen(true);
  };

  const handleDeleteClient = (client: any) => {
    setIsActionSheetOpen(false);
    showAlert({
      title: "Eliminar Cliente",
      message: `¿Estás seguro de que deseas eliminar a ${client.name}? Se borrarán también todos sus préstamos y pagos asociados. Esta acción no se puede deshacer.`,
      type: "warning",
      onConfirm: async () => {
        try {
          const uid = auth.currentUser?.uid;
          const targetUid = profile?.ownerId || uid;
          
          // 1. Delete associated Loans
          const qLoans = query(
            collection(db, "loans"), 
            where("clientId", "==", client.id),
            where("ownerId", "==", targetUid)
          );
          const loanSnap = await getDocs(qLoans);
          const loanDeletes = loanSnap.docs.map(d => deleteDoc(doc(db, "loans", d.id)));
          
          // 2. Delete associated Payments
          const qPayments = query(
            collection(db, "payments"), 
            where("clientId", "==", client.id),
            where("ownerId", "==", targetUid)
          );
          const paymentSnap = await getDocs(qPayments);
          const paymentDeletes = paymentSnap.docs.map(d => deleteDoc(doc(db, "payments", d.id)));
          
          // Execute all deletes
          await Promise.all([...loanDeletes, ...paymentDeletes]);
          
          // 3. Delete the Client
          await deleteDoc(doc(db, "clients", client.id));
          
          await addNotification(
            auth.currentUser?.uid || "",
            "Cliente Eliminado",
            `Se eliminó a ${client.name} y todos sus datos asociados.`,
            "overdue"
          );
          
          showAlert({ title: "¡Listo!", message: "Cliente y todos sus datos eliminados correctamente.", type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: "Error al eliminar: " + error.message, type: "error" });
        }
      },
    });
  };

  const handleCallClient = (client: any) => {
    setIsActionSheetOpen(false);
    if (client.phone) {
      const phone = client.phone.replace(/[^0-9]/g, "");
      Linking.openURL(`tel:${phone}`).catch(() =>
        showAlert({ title: "Error", message: "No se pudo iniciar la llamada", type: "error" })
      );
    } else {
      showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono registrado", type: "info" });
    }
  };

  const pickEditPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });
    if (!result.canceled) {
      setEditPhotoUri(result.assets[0].uri);
    }
  };

  const openEditModal = async (client: any) => {
    setIsActionSheetOpen(false);
    setEditName(client.name || "");
    setEditPhone(client.phone || "");
    setEditAddress(client.address || "");
    setEditPhotoUri(client.photoURL || null);
    setSelectedRouteId(client.routeId || "general");
    setEditDni(client.dni || "");
    setEditLoanAmount("");
    setEditLoanInterest("");
    setEditLoanInstallments("");

    const loanId = clientActiveLoanIds[client.id];
    if (loanId) {
      try {
        const loanSnap = await getDoc(doc(db, "loans", loanId));
        if (loanSnap.exists()) {
          const loanData = loanSnap.data();
          setEditLoanBalance(loanData.balance?.toString() || "0");
          setEditLoanAmount(loanData.amount?.toString() || "");
          setEditLoanInterest(loanData.interest?.toString() || "");
          setEditLoanInstallments(loanData.installments?.toString() || "");
          if (loanData.startDate) {
            setEditLoanDate(new Date(loanData.startDate));
          }
          setEditLoanFrequency(loanData.frequency || "diario");
          setHasActiveLoanToEdit(true);
        }
      } catch (error) {
        console.log("Error fetching loan for edit:", error);
      }
    }
    
    setIsEditModalOpen(true);
  };

  const handleEditClient = async () => {
    if (!editName.trim()) return showAlert({ title: "Error", message: "El nombre es obligatorio", type: "error" });
    setIsEditSaving(true);
    try {
      let finalPhotoURL = editPhotoUri;

      // 1. If photo changed and it's a local URI, upload it
      if (editPhotoUri && editPhotoUri.startsWith("file://")) {
        const response = await fetch(editPhotoUri);
        const blob = await response.blob();
        const photoRef = ref(storage, `clients/${actionClient.id}_${Date.now()}.jpg`);
        await uploadBytes(photoRef, blob);
        finalPhotoURL = await getDownloadURL(photoRef);
      }

      // 2. Update Client
      await setDoc(
        doc(db, "clients", actionClient.id),
        { 
          name: editName, 
          phone: editPhone, 
          dni: editDni,
          address: editAddress, 
          routeId: selectedRouteId,
          photoURL: finalPhotoURL 
        },
        { merge: true },
      );

      // 3. Update or CREATE Loan
      const balanceNum = parseFloat(editLoanBalance);
      const amountNum = parseFloat(editLoanAmount);
      const interestNum = parseFloat(editLoanInterest);
      const installmentsNum = parseInt(editLoanInstallments);

      // If any loan data is provided, we process it
      if (!isNaN(amountNum) || !isNaN(balanceNum)) {
        let loanId = clientActiveLoanIds[actionClient.id];
        const isNewLoan = !loanId;
        
        if (isNewLoan) {
          loanId = Math.random().toString(36).substring(7);
        }

        const updateData: any = {
          clientId: String(actionClient.id).trim(),
          clientName: editName,
          ownerId: profile?.ownerId || auth.currentUser?.uid,
          startDate: editLoanDate.toISOString(),
          status: (balanceNum > 0) ? "pending" : "paid",
          updatedAt: new Date().toISOString()
        };

        if (isNewLoan) {
          updateData.createdAt = new Date().toISOString();
          updateData.createdBy = auth.currentUser?.uid;
        }

        if (!isNaN(balanceNum)) updateData.balance = balanceNum;
        if (!isNaN(amountNum)) updateData.amount = amountNum;
        if (!isNaN(interestNum)) updateData.interest = interestNum;
        if (!isNaN(installmentsNum)) updateData.installments = installmentsNum;

        // Recalculate totals if possible
        if (!isNaN(amountNum) && !isNaN(interestNum)) {
          const total = amountNum * (1 + interestNum / 100);
          updateData.totalAmount = total;
          updateData.frequency = editLoanFrequency;

          if (!isNaN(installmentsNum) && installmentsNum > 0) {
            const instAmount = total / installmentsNum;
            updateData.installmentAmount = instAmount;
            
            // Generate full schedule
            updateData.schedule = LoanService.generateSchedule(
              editLoanDate,
              installmentsNum,
              editLoanFrequency,
              instAmount
            );
            
            // Calculate end date
            updateData.endDate = LoanService.calculateEndDate(
              editLoanDate,
              installmentsNum,
              editLoanFrequency
            );
          }
        }

        await setDoc(doc(db, "loans", loanId), updateData, { merge: true });
      }

      showAlert({ title: "¡Listo!", message: "Datos actualizados y sincronizados correctamente.", type: "success" });
      setIsEditModalOpen(false);
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsEditSaving(false);
    }
  };

  const handleViewDisbursementReceipt = async (client: any) => {
    const loanId = clientActiveLoanIds[client.id];
    if (!loanId) {
      return showAlert({ 
        title: "Sin Préstamo Activo", 
        message: "Este cliente no tiene un préstamo activo para generar el recibo de desembolso.", 
        type: "info" 
      });
    }

    try {
      const loanSnap = await getDoc(doc(db, "loans", loanId));
      if (loanSnap.exists()) {
        const loanData = loanSnap.data();
        const pInstallments = loanData.schedule ? loanData.schedule.filter((s: any) => s.status === "paid").length : 0;
        
        navigation.navigate("Receipt", { 
          loan: { ...loanData, id: loanId, paidInstallments: pInstallments }, 
          type: "disbursement" 
        });
      } else {
        showAlert({ title: "Error", message: "No se encontró la información del préstamo.", type: "error" });
      }
    } catch (error: any) {
      showAlert({ title: "Error", message: "Error al cargar el recibo: " + error.message, type: "error" });
    }
  };

  const renderClientItem = ({ item, index }: { item: any; index: number }) => {
    const initial = item.name ? item.name[0].toUpperCase() : "?";
    const balance = clientBalances[item.id] ?? 0;
    const hasActiveLoans = balance > 0;
    const status = clientStatuses[item.id] || "up_to_date";

    // Semaphore Colors
    const getStatusColors = () => {
      switch (status) {
        case "overdue":
          return { bg: "#ef4444", text: "#ef4444", label: "ATRASO" };
        case "pending_today":
          return { bg: "#facc15", text: "#facc15", label: "COBRAR HOY" };
        default:
          return { bg: hasActiveLoans ? colors.primary : colors.subtext, text: hasActiveLoans ? colors.text : colors.subtext, label: hasActiveLoans ? "AL DÍA" : "SIN DEUDA" };
      }
    };

    const statusColors = getStatusColors();

    const isNewClient = item.createdAt && (Date.now() - new Date(item.createdAt).getTime()) / (1000 * 3600 * 24) < 7;

    // Robust date parsing — handles ISO strings, Firestore Timestamps, and plain date strings
    const parseDateSafe = (raw: any): string => {
      if (!raw) return "";
      try {
        let d: Date;
        if (raw?.toDate) d = raw.toDate();
        else if (typeof raw === "number") d = new Date(raw);
        else d = new Date(raw);

        if (isNaN(d.getTime())) return "";

        const day = String(d.getDate()).padStart(2, '0');
        const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
        const month = months[d.getMonth()];
        const year = d.getFullYear();

        return `${day} ${month}. ${year}`;
      } catch {
        return "";
      }
    };

    const loanStartRaw = clientLoanDates[item.id];
    const displayDate = parseDateSafe(loanStartRaw) || parseDateSafe(item.createdAt) || item.date || "";

    const handleWhatsApp = () => {
      if (item.phone) {
        let phone = item.phone.replace(/[^0-9]/g, "");
        
        if (phone.length < 8) {
          return showAlert({ 
            title: "Número No Válido", 
            message: `El número "${phone}" es muy corto para WhatsApp. Asegúrate de incluir el código de país (Ej: 51 para Perú).`, 
            type: "warning" 
          });
        }

        // Si empieza con 9 y tiene 9 dígitos, probablemente falta el código de país
        if (phone.length === 9 && phone.startsWith("9")) {
          return showAlert({
            title: "Falta Código de País",
            message: "El número parece ser de Perú pero le falta el 51 al inicio. Por favor edita el cliente y agrégalo.",
            type: "warning"
          });
        }

        Linking.openURL(`whatsapp://send?phone=${phone}`).catch(() =>
          showAlert({ title: "Error", message: "No se encontró WhatsApp instalado", type: "error" })
        );
      } else {
        showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono registrado", type: "info" });
      }
    };

    return (
      <Animated.View 
        entering={FadeInDown.delay(index * 50).duration(400)}
        layout={LinearTransition.springify()}
        style={[styles.clientCard, status !== "up_to_date" && { borderColor: statusColors.bg + "40", borderWidth: 2 }]}
      >
        {/* Row 1: Avatar + Info + Balance (Fija sin solapamiento) */}
        <View style={styles.cardHeader}>
          {/* Avatar */}
          <View style={[styles.avatarBox, { backgroundColor: statusColors.bg + "15", overflow: "hidden" }]}>
            {item.photoURL ? (
              <Image source={{ uri: item.photoURL }} style={{ width: "100%", height: "100%" }} />
            ) : (
              <Text style={[styles.avatarText, { color: statusColors.bg }]}>{initial}</Text>
            )}
          </View>
          
          {/* Centro: nombre + meta. Ocupa todo el espacio disponible */}
          <View style={styles.clientMeta}>
            {/* Nombre truncado + badge NUEVO en misma fila */}
            <View style={styles.nameRow}>
              <Text style={styles.clientName} numberOfLines={1} ellipsizeMode="tail">
                {item.name}
              </Text>
              {isNewClient && (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NUEVO</Text>
                </View>
              )}
            </View>

            {/* Meta: teléfono + fecha */}
            <View style={styles.subMeta}>
              <View style={styles.metaItem}>
                <Phone size={11} color={colors.subtext} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {item.phone || "Sin teléfono"}
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Calendar size={11} color={colors.subtext} />
                <Text style={styles.metaText} numberOfLines={1}>{displayDate}</Text>
              </View>
            </View>
          </View>

          {/* Derecha: monto + etiqueta. Fijo, no crece */}
          <View style={styles.balanceContainer}>
            <Text style={[styles.balanceText, { color: hasActiveLoans ? colors.text : colors.subtext }]} numberOfLines={1}>
              {localization.currency} {balance.toFixed(2)}
            </Text>
            <View style={[styles.debtBadge, { backgroundColor: statusColors.bg + "20", borderColor: statusColors.bg }]}>
              <Text style={[styles.debtBadgeText, { color: statusColors.bg }]}>
                {statusColors.label}
              </Text>
            </View>
          </View>
        </View>

        {/* Row 2: Acciones */}
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={[
              styles.pendienteButton,
              {
                backgroundColor: statusColors.bg + "18",
                borderColor: statusColors.bg,
              },
            ]}
            onPress={() => navigation.navigate("Loans", { clientId: item.id, clientName: item.name })}
          >
            <Text style={[styles.pendienteText, { color: statusColors.bg }]}>
              {status === "overdue" ? "VER MORA" : status === "pending_today" ? "COBRAR AHORA" : hasActiveLoans ? "VER PRÉSTAMO" : "SIN DEUDA"}
            </Text>
          </TouchableOpacity>
          <View style={styles.actionIcons}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => {
                const loanId = clientActiveLoanIds[item.id];
                if (loanId) {
                  navigation.navigate("LoanCalendar", { loanId });
                } else {
                  showAlert({ title: "Sin Préstamo Activo", message: "Este cliente no tiene préstamos activos para ver el calendario.", type: "info" });
                }
              }}
            >
              <Calendar size={18} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleWhatsApp}
            >
              <MessageCircle size={18} color={colors.accent} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => handleViewDisbursementReceipt(item)}
            >
              <FileText size={18} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => openActionSheet(item)}
            >
              <MoreVertical size={18} color={colors.subtext} />
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={colors.header} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()}>
          <Menu size={24} color={colors.text} />
        </TouchableOpacity>
        
        {isSearching ? (
          <TextInput
            style={styles.headerSearchInput}
            placeholder="Buscar cliente..."
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
            autoFocus
          />
        ) : (
          <Text style={styles.headerTitle}>Clientes</Text>
        )}

        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => {
              setIsSearching(!isSearching);
              if (isSearching) setSearch("");
            }}
          >
            {isSearching ? <X size={24} color={colors.text} /> : <Search size={24} color={colors.text} />}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIcon}
              onPress={() => {}}
          >
            <ShieldCheck size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          onPress={() => setActiveTab("ACTIVOS")}
          style={[styles.tab, activeTab === "ACTIVOS" && styles.activeTab]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "ACTIVOS" && styles.activeTabText,
            ]}
          >
            ACTIVOS
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab("ANTIGUOS")}
          style={[styles.tab, activeTab === "ANTIGUOS" && styles.activeTab]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "ANTIGUOS" && styles.activeTabText,
            ]}
          >
            ANTIGUOS
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={displayedClients}
          renderItem={renderClientItem}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <View style={[styles.summaryCard, { backgroundColor: colors.primary }]}>
              <View>
                <Text style={styles.summaryLabel}>SALDO TOTAL</Text>
                <Text style={styles.summaryValue}>{localization.currency} {totalBalance.toFixed(2)}</Text>
              </View>
              <View style={styles.activeContainer}>
                <Text style={styles.summaryLabel}>ACTIVOS</Text>
                <Text style={styles.activeCount}>{activeClients.length}</Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={{ alignItems: "center", marginTop: 60 }}>
              <Text style={{ color: colors.subtext, fontSize: 16, fontWeight: "600" }}>
                {activeTab === "ACTIVOS" ? "No hay clientes con deuda activa" : "No hay clientes sin deuda"}
              </Text>
            </View>
          }
          contentContainerStyle={styles.scrollContent}
          removeClippedSubviews={true}
          maxToRenderPerBatch={10}
          initialNumToRender={10}
          windowSize={5}
        />
      )}


      {/* Add Client Modal — Compact Redesign */}
      <Modal visible={isModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { minHeight: 0, paddingBottom: 30 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.dragIndicator} />
              <View style={styles.modalHeaderInner}>
                <Text style={styles.modalTitle}>Nuevo Cliente</Text>
                <TouchableOpacity onPress={() => setIsModalOpen(false)} style={styles.closeBtn}>
                  <X size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.compactForm}>
              <View style={[styles.formRow, { alignItems: "flex-end", marginBottom: -5 }]}>
                {/* Photo Upload Box */}
                <View style={{ marginBottom: 20 }}>
                  <TouchableOpacity 
                    style={{
                      width: 50, 
                      height: 50, 
                      borderRadius: 25, 
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: newPhotoUri ? colors.primary : colors.border,
                      justifyContent: "center",
                      alignItems: "center",
                      overflow: "hidden"
                    }}
                    onPress={handleSelectPhoto}
                  >
                    {newPhotoUri ? (
                      <Image source={{ uri: newPhotoUri }} style={{ width: "100%", height: "100%" }} />
                    ) : (
                      <Camera size={20} color={colors.subtext} />
                    )}
                  </TouchableOpacity>
                </View>

                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>Nombre</Text>
                  <TextInput
                    style={styles.compactInput}
                    placeholder="Ej: Juan Pérez"
                    placeholderTextColor={colors.placeholder}
                    value={newName}
                    onChangeText={setNewName}
                  />
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>DNI / Doc.</Text>
                  <TextInput
                    style={styles.compactInput}
                    placeholder="Ej: 12345678"
                    placeholderTextColor={colors.placeholder}
                    keyboardType="numeric"
                    value={newDni}
                    onChangeText={setNewDni}
                  />
                </View>

                <View style={[styles.inputGroup, { flex: 1.5 }]}>
                  <Text style={styles.inputLabel}>Teléfono</Text>
                  <View style={styles.phoneInputRow}>
                    <TouchableOpacity 
                      style={{
                        paddingHorizontal: 12,
                        justifyContent: "center",
                        alignItems: "center",
                        borderRightWidth: 1,
                        borderRightColor: colors.border,
                        backgroundColor: colors.border + "30"
                      }}
                      onPress={() => {
                        if (!newPhone.startsWith(localization.code)) {
                          setNewPhone(localization.code + " " + newPhone.replace(/[^0-9]/g, ''));
                        }
                      }}
                    >
                      <Text style={{fontSize: 16}}>{localization.flag || "🌎"}</Text>
                    </TouchableOpacity>
                    <TextInput
                      style={[styles.phoneInput, { flex: 1, marginLeft: 0 }]}
                      placeholder="987 654..."
                      placeholderTextColor={colors.placeholder}
                      keyboardType="phone-pad"
                      value={newPhone}
                      onChangeText={setNewPhone}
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
                  value={newAddress}
                  onChangeText={setNewAddress}
                />
              </View>

              <TouchableOpacity
                style={styles.compactSubmitBtn}
                onPress={handleAddClient}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color={colors.text} />
                ) : (
                  <>
                    <CheckCircle size={20} color={colors.onPrimary} />
                    <Text style={styles.compactSubmitText}>REGISTRAR CLIENTE</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Action Sheet: Menú de 3 puntos ── */}
      <Modal
        visible={isActionSheetOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsActionSheetOpen(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }}
          activeOpacity={1}
          onPress={() => setIsActionSheetOpen(false)}
        />
        <View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 40,
            borderTopRightRadius: 40,
            padding: 24,
            paddingBottom: 40,
            borderTopWidth: 1,
            borderColor: colors.border,
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
          }}
        >
          {/* Handle */}
          <View
            style={{
              width: 40,
              height: 5,
              backgroundColor: colors.border,
              borderRadius: 3,
              alignSelf: "center",
              marginBottom: 20,
            }}
          />

          {/* Client name header */}
          <Text
            style={{
              color: colors.text,
              fontSize: 18,
              fontWeight: "900",
              marginBottom: 6,
            }}
          >
            {actionClient?.name}
          </Text>
          <Text
            style={{ color: colors.subtext, fontSize: 13, marginBottom: 24 }}
          >
            {actionClient?.phone || "Sin teléfono"}
          </Text>

          {/* Options */}
          {[
            {
              icon: PlusCircle,
              label: "Nuevo Préstamo",
              onPress: () => {
                setIsActionSheetOpen(false);
                navigation.navigate("Loans", { openAdd: true, client: actionClient });
              },
              color: "#00c288",
            },
            {
              icon: ClipboardList,
              label: "Ver Préstamos",
              onPress: () => { setIsActionSheetOpen(false); navigation.navigate("Loans"); },
              color: "#00e5ff",
            },
            {
              icon: Settings,
              label: "EDICIÓN MAESTRA",
              onPress: () => openEditModal(actionClient),
              color: colors.primary,
              isMaster: true,
            },
            {
              icon: Pencil,
              label: "Editar Cliente",
              onPress: () => openEditModal(actionClient),
              color: "#8b949e",
            },
            {
              icon: PhoneCall,
              label: "Llamar",
              onPress: () => handleCallClient(actionClient),
              color: "#3b82f6",
            },
            {
              icon: MessageCircle,
              label: "Enviar WhatsApp",
              onPress: () => {
                setIsActionSheetOpen(false);
                if (actionClient?.phone) {
                  const phone = actionClient.phone.replace(/[^0-9]/g, "");
                  Linking.openURL(`whatsapp://send?phone=${phone}`).catch(() =>
                    showAlert({ title: "Error", message: "No se encontró WhatsApp", type: "error" })
                  );
                } else {
                  showAlert({ title: "Sin número", message: "Este cliente no tiene teléfono", type: "warning" });
                }
              },
              color: "#25d366",
            },
            {
              icon: Trash2,
              label: "Eliminar Cliente",
              onPress: () => handleDeleteClient(actionClient),
              color: "#ef4444",
              danger: true,
            },
          ].map((option, index, array) => (
            <TouchableOpacity
              key={index}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingVertical: 18,
                borderBottomWidth: index < array.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
              onPress={option.onPress}
            >
              <View style={{ 
                width: 40, 
                height: 40, 
                borderRadius: 12, 
                backgroundColor: option.color + "15", 
                justifyContent: "center", 
                alignItems: "center",
                marginRight: 16
              }}>
                <option.icon size={20} color={option.color} />
              </View>
              <Text style={{ 
                color: option.danger ? "#ef4444" : (option.isMaster ? colors.primary : colors.text), 
                fontSize: 16, 
                fontWeight: option.isMaster ? "900" : "700" 
              }}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={{
              marginTop: 20,
              height: 60,
              borderRadius: 20,
              backgroundColor: colors.border + "40",
              justifyContent: "center",
              alignItems: "center",
              borderWidth: 1,
              borderColor: colors.border,
            }}
            onPress={() => setIsActionSheetOpen(false)}
          >
            <Text style={{ color: colors.danger, fontSize: 16, fontWeight: "800" }}>
              Cancelar
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* ── Edit Client Modal ── */}
      <Modal visible={isEditModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.dragIndicator} />
              <View style={styles.modalHeaderInner}>
                <Text style={styles.modalTitle}>Editar Cliente</Text>
                <TouchableOpacity onPress={() => setIsEditModalOpen(false)} style={styles.closeBtn}>
                  <X size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Photo Section */}
              <View style={{ alignItems: "center", marginBottom: 25 }}>
                <TouchableOpacity onPress={pickEditPhoto} style={styles.editPhotoContainer}>
                  {editPhotoUri ? (
                    <Image source={{ uri: editPhotoUri }} style={styles.editPhotoImage} />
                  ) : (
                    <View style={styles.editPhotoPlaceholder}>
                      <Camera size={30} color={colors.primary} />
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "700", marginTop: 5 }}>CAMBIAR FOTO</Text>
                    </View>
                  )}
                  <View style={styles.editPhotoBadge}>
                    <Pencil size={14} color="white" />
                  </View>
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nombre Completo</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del cliente"
                  placeholderTextColor={colors.placeholder}
                  value={editName}
                  onChangeText={setEditName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Teléfono / WhatsApp</Text>
                <TextInput
                  style={styles.input}
                  placeholder="+51 000 000 000"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="phone-pad"
                  value={editPhone}
                  onChangeText={setEditPhone}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>DNI / Doc.</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Número de documento"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="numeric"
                  value={editDni}
                  onChangeText={setEditDni}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Dirección</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Dirección del cliente"
                  placeholderTextColor={colors.placeholder}
                  value={editAddress}
                  onChangeText={setEditAddress}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Ruta de Cobro</Text>
                <View style={styles.routeSelectorContainer}>
                  {routes.map((route) => (
                    <TouchableOpacity
                      key={route.id}
                      style={[
                        styles.routeBadge,
                        selectedRouteId === route.id && styles.routeBadgeActive,
                      ]}
                      onPress={() => setSelectedRouteId(route.id)}
                    >
                      <Text
                        style={[
                          styles.routeBadgeText,
                          selectedRouteId === route.id && styles.routeBadgeTextActive,
                        ]}
                      >
                        {route.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Loan Section (Master Edit Always Visible) */}
              <View style={styles.editLoanSection}>
                  <Text style={styles.sectionDividerTitle}>DATOS DEL PRÉSTAMO</Text>
                  
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Fecha de Préstamo (Inicio)</Text>
                    <TouchableOpacity 
                      style={[styles.input, { justifyContent: 'center' }]} 
                      onPress={() => setShowLoanDatePicker(true)}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 15 }}>
                          {(() => {
                            const d = editLoanDate;
                            const day = String(d.getDate()).padStart(2, '0');
                            const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
                            return `${day} de ${months[d.getMonth()]} de ${d.getFullYear()}`;
                          })()}
                        </Text>
                        <Calendar size={18} color={colors.primary} />
                      </View>
                    </TouchableOpacity>
                    {showLoanDatePicker && (
                      <DateTimePicker
                        value={editLoanDate}
                        mode="date"
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        onChange={(event, date) => {
                          setShowLoanDatePicker(false);
                          if (date) setEditLoanDate(date);
                        }}
                      />
                    )}
                  </View>

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Monto Prestado</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="0.00"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={editLoanAmount}
                        onChangeText={setEditLoanAmount}
                      />
                    </View>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Interés %</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="20"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={editLoanInterest}
                        onChangeText={setEditLoanInterest}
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
                            onPress={() => setEditLoanFrequency(f)}
                            style={[
                              {
                                flex: 1,
                                height: 50,
                                borderRadius: 12,
                                backgroundColor: colors.background,
                                borderWidth: 1,
                                borderColor: colors.border,
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: 4
                              },
                              editLoanFrequency === f && {
                                borderColor: colors.primary,
                                backgroundColor: colors.primary + '10'
                              }
                            ]}
                          >
                            <Icon size={16} color={editLoanFrequency === f ? colors.primary : colors.subtext} />
                            <Text style={[
                              { fontSize: 9, fontWeight: '900', color: colors.subtext },
                              editLoanFrequency === f && { color: colors.primary }
                            ]}>
                              {f.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Cuotas Totales</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="24"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={editLoanInstallments}
                        onChangeText={setEditLoanInstallments}
                      />
                    </View>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Saldo Pendiente ({localization.currency})</Text>
                      <TextInput
                        style={[styles.input, { color: colors.warning, fontWeight: "800" }]}
                        placeholder="0.00"
                        placeholderTextColor={colors.placeholder}
                        keyboardType="numeric"
                        value={editLoanBalance}
                        onChangeText={setEditLoanBalance}
                      />
                    </View>
                  </View>


                  <Text style={{ color: colors.subtext, fontSize: 11, marginTop: -5, marginBottom: 15 }}>
                    ⚠️ Editar estos valores recalculará el total y el cronograma del préstamo.
                  </Text>
                </View>

              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleEditClient}
                disabled={isEditSaving}
              >
                {isEditSaving ? (
                  <ActivityIndicator color={colors.text} />
                ) : (
                  <Text style={styles.submitButtonText}>Guardar Cambios</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Welcome Guide Modal */}
      <Modal visible={showWelcomeGuide} animationType="fade" transparent={true}>
        <View style={styles.guideOverlay}>
          <View style={styles.guideCard}>
            <View style={styles.guideIconBox}>
              <Star size={32} color={colors.primary} />
            </View>
            <Text style={styles.guideTitle}>¡Bienvenido a PrestaHD!</Text>
            <Text style={styles.guideText}>
              {guideStep === 0 && "Esta es tu lista de Clientes. Aquí verás a todas las personas registradas, tengan o no un préstamo activo."}
              {guideStep === 1 && "Para registrar un préstamo, primero debes crear al cliente presionando el botón morado (+) abajo, o buscarlo aquí."}
              {guideStep === 2 && "Los clientes recién creados se quedarán en 'ACTIVOS' por 7 días para que los encuentres rápido y les asignes un préstamo."}
            </Text>
            
            <View style={styles.guideDots}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.guideDot, guideStep === i && styles.guideDotActive]} />
              ))}
            </View>

            <TouchableOpacity 
              style={styles.guideButton}
              onPress={() => {
                if (guideStep < 2) setGuideStep(guideStep + 1);
                else finishGuide();
              }}
            >
              <Text style={styles.guideButtonText}>
                {guideStep < 2 ? "Siguiente" : "¡Empezar!"}
              </Text>
              {guideStep < 2 && <ArrowRight size={18} color={colors.background} style={{ marginLeft: 5 }} />}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  guideOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "center", alignItems: "center", padding: 20 },
  guideCard: { backgroundColor: colors.card, width: "100%", padding: 30, borderRadius: 32, alignItems: "center", borderWidth: 1, borderColor: colors.primary + "30" },
  guideIconBox: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primary + "15", justifyContent: "center", alignItems: "center", marginBottom: 20 },
  guideTitle: { color: colors.text, fontSize: 24, fontWeight: "900", marginBottom: 15, textAlign: "center", letterSpacing: -0.5 },
  guideText: { color: colors.subtext, fontSize: 16, textAlign: "center", lineHeight: 24, marginBottom: 30, fontWeight: "500" },
  guideDots: { flexDirection: "row", gap: 8, marginBottom: 30 },
  guideDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  guideDotActive: { width: 24, backgroundColor: colors.primary },
  guideButton: { flexDirection: "row", backgroundColor: colors.primary, width: "100%", height: 56, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  guideButtonText: { color: colors.background, fontSize: 18, fontWeight: "900" },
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
  headerIcon: { padding: 4 },
  headerSearchInput: { flex: 1, color: colors.text, fontSize: 18, fontWeight: "700", marginHorizontal: 15, paddingVertical: 5 },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  activeTab: { borderBottomColor: colors.primary },
  tabText: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.subtext,
    letterSpacing: 1,
  },
  activeTabText: { color: colors.primary },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120, paddingTop: 20 },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: 28,
    padding: 25,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 25,
    borderWidth: 1,
    borderColor: colors.border,
  },
  compactForm: { gap: 15 },
  formRow: { flexDirection: "row", gap: 15, alignItems: "center" },
  compactInput: {
    backgroundColor: colors.card,
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 15,
    color: colors.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  phoneInputRow: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: 12,
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  areaCodeInput: {
    width: 50,
    height: "100%",
    textAlign: "center",
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700",
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  phoneInput: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 10,
    color: colors.text,
    fontSize: 14,
  },
  compactLocationBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "#00c28850",
    justifyContent: "center",
    alignItems: "center",
  },
  compactSubmitBtn: {
    flexDirection: "row",
    backgroundColor: colors.primary,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
    gap: 10,
  },
  compactSubmitText: {
    color: colors.background,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: "900",
    color: colors.primary,
    letterSpacing: 1,
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -1,
  },
  activeContainer: { alignItems: "center" },
  activeCount: {
    fontSize: 32,
    fontWeight: "900",
    color: colors.primary,
    letterSpacing: -1,
  },
  clientCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    paddingBottom: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  avatarBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  avatarText: { fontSize: 20, fontWeight: "900", color: colors.primary },
  clientMeta: { flex: 1, marginLeft: 12, minWidth: 0 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 5,
    flexWrap: "nowrap",
  },
  clientName: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    flexShrink: 1,
    flexGrow: 0,
  },
  newBadge: {
    backgroundColor: colors.primary + "18",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.primary + "40",
    flexShrink: 0,
  },
  newBadgeText: { color: colors.primary, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  subMeta: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 11, fontWeight: "600", color: colors.subtext },
  balanceContainer: { alignItems: "flex-end", flexShrink: 0, marginLeft: 10 },
  balanceText: { fontSize: 15, fontWeight: "900", color: colors.text, textAlign: "right" },
  debtBadge: {
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: "flex-end",
  },
  debtBadgeText: { fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  // legacy kept for compatibility
  gestionText: { fontSize: 9, fontWeight: "800", color: colors.primary, marginTop: 4, letterSpacing: 0.5 },
  progressContainer: { marginVertical: 15 },
  progressBar: { height: 6, backgroundColor: colors.background, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.warning, borderRadius: 3 },
  cardActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  pendienteButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  pendienteText: { fontSize: 11, fontWeight: "900" },
  actionIcons: { flexDirection: "row", gap: 8 },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  fab: {
    position: "absolute",
    bottom: 30,
    right: 20,
    backgroundColor: colors.primary,
    width: 65,
    height: 65,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    minHeight: "70%",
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
    marginBottom: 25,
  },
  modalTitle: { color: colors.text, fontSize: 24, fontWeight: "900", letterSpacing: -1 },
  modalBody: { flex: 1 },
  inputGroup: { marginBottom: 16 },
  inputLabel: {
    color: colors.subtext,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 8,
    marginLeft: 4,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: 16,
    height: 52,
    paddingHorizontal: 15,
    color: colors.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  submitButton: {
    backgroundColor: colors.primary,
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 40,
  },
  submitButtonText: { color: colors.background, fontSize: 18, fontWeight: "900" },
  routeSelectorContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 5,
  },
  routeBadge: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  routeBadgeActive: {
    backgroundColor: colors.primary + "15",
    borderColor: colors.primary,
  },
  routeBadgeText: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: "800",
  },
  routeBadgeTextActive: {
    color: colors.primary,
  },
  locationBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    height: 55,
    borderRadius: 20,
    borderColor: colors.border,
    marginBottom: 20,
    gap: 10,
  },
  locationBtnActive: {
    backgroundColor: "#00e5ff20",
    borderColor: colors.primary,
  },
  locationBtnText: {
    color: colors.subtext,
    fontSize: 13,
    fontWeight: "900",
  },
  // Advanced Edit Styles
  editPhotoContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.primary,
    padding: 3,
    position: "relative",
  },
  editPhotoImage: {
    width: "100%",
    height: "100%",
    borderRadius: 60,
  },
  editPhotoPlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 60,
  },
  editPhotoBadge: {
    position: "absolute",
    bottom: 5,
    right: 5,
    backgroundColor: colors.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: colors.background,
  },
  editLoanSection: {
    marginTop: 10,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionDividerTitle: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 15,
    textAlign: "center",
  },
});
