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
  Star,
  ArrowRight,
  Siren,
  Banknote,
  Users,
  TrendingUp,
  MapPin,
} from "lucide-react-native";
import * as Location from "expo-location";
import { localDb } from "../services/localDb";
import { LoanService, PaymentFrequency } from "../services/LoanService";
import { 
  doc, 
  getDoc, 
  setDoc,
  updateDoc,
  onSnapshot,
  collection,
  query,
  where
} from "@react-native-firebase/firestore";
import { db, auth, storage } from "../firebase";
import { formatShortDate, getTodayStr } from "../utils/dateUtils";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { ZoomIn, FadeInDown, FadeInRight, LinearTransition } from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAlert } from "../contexts/AlertContext";
import { addNotification } from "../services/NotificationService";
import * as ImagePicker from "expo-image-picker";

import { PremiumLabel } from "../components/PremiumLabel";
import { ClientFlyAnimation } from "../components/ClientFlyAnimation";
import { ScreenHeader } from "../components/ScreenHeader";

export const ClientsScreen = ({ navigation, route }: any) => {

  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [localization, setLocalization] = useState({ code: "+51", currency: "S/.", flag: "🇵🇪" });
  const [clients, setClients] = useState([]);
  const [clientBalances, setClientBalances] = useState<Record<string, number>>({});
  const [clientTotalAmounts, setClientTotalAmounts] = useState<Record<string, number>>({});
  const [activeTab, setActiveTab] = useState("ACTIVOS");
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newDni, setNewDni] = useState("");
  const [newPhotoUri, setNewPhotoUri] = useState(null);

  const [newAddress, setNewAddress] = useState("");
  const [newCoords, setNewCoords] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [search, setSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  // 3-dot Action Sheet
  const [actionClient, setActionClient] = useState(null);
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);


  // Edit Client Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPhotoUri, setEditPhotoUri] = useState(null);
  const [editLoanDate, setEditLoanDate] = useState(new Date());
  const [editLoanBalance, setEditLoanBalance] = useState("");
  const [showLoanDatePicker, setShowLoanDatePicker] = useState(false);
  const [hasActiveLoanToEdit, setHasActiveLoanToEdit] = useState(false);
  const [isEditSaving, setIsEditSaving] = useState(false);
  const [editDni, setEditDni] = useState("");
  const [editLoanAmount, setEditLoanAmount] = useState("");
  const [editLoanInterest, setEditLoanInterest] = useState("");
  const [editLoanInstallments, setEditLoanInstallments] = useState("");
  const [editLoanFrequency, setEditLoanFrequency] = useState("diario");
  const [initialAmount, setInitialAmount] = useState("");
  const [initialInterest, setInitialInterest] = useState("");
  const [initialInstallments, setInitialInstallments] = useState("");
  const [initialFrequency, setInitialFrequency] = useState("diario");
  const [initialDate, setInitialDate] = useState(new Date());
  const [initialPaidCount, setInitialPaidCount] = useState(0);
  const [editingLoanId, setEditingLoanId] = useState<string | null>(null);
  const [editIncludeSundays, setEditIncludeSundays] = useState(false);

  // Routes System
  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState("general");
  const [showRoutePicker, setShowRoutePicker] = useState(false);

  // Loan start dates per client
  const [clientLoanDates, setClientLoanDates] = useState({});
  const [clientActiveLoanIds, setClientActiveLoanIds] = useState({});
  const [clientStatuses, setClientStatuses] = useState<Record<string, string>>({});
  const [clientReputations, setClientReputations] = useState({});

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

  const handleAmountChange = (text: string) => {
    setEditLoanAmount(text);
    const amountNum = parseFloat(text) || 0;
    const interestNum = parseFloat(editLoanInterest) || 20;
    const total = amountNum * (1 + interestNum / 100);
    setEditLoanBalance(total.toFixed(2));
  };

  const handleInterestChange = (text: string) => {
    setEditLoanInterest(text);
    const amountNum = parseFloat(editLoanAmount) || 0;
    const interestNum = parseFloat(text) || 0;
    const total = amountNum * (1 + interestNum / 100);
    setEditLoanBalance(total.toFixed(2));
  };

  useEffect(() => {
    if (route && route.params && route.params.openAdd) {
      setIsModalOpen(true);
      navigation.setParams({ openAdd: undefined });
    }
  }, [route && route.params && route.params.openAdd]);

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
      quality: 0.3,
      base64: true,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setNewPhotoUri(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const handleAddClient = async () => {
    const fullName = newClientName.trim();
    if (!fullName) {
      showAlert({ title: "Error", message: "El nombre completo es obligatorio", type: "error" });
      return;
    }
    setIsSaving(true);
    try {
      const uid = auth.currentUser?.uid;
      const ownerId = (profile ? profile.ownerId : undefined) || uid || "anonymous";
      const clientId = `client_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      
      // Safety phone completion
      let fullPhone = newPhone.trim();
      if (fullPhone && !fullPhone.startsWith("+")) {
        const onlyDigits = fullPhone.replace(/[^0-9]/g, "");
        fullPhone = (localization.code || "+51") + onlyDigits;
      }

      // Base64 storage to avoid cloud permissions and stay "Local-First"
      let uploadedPhotoUrl = newPhotoUri || "";

      const newClient = {
        id: clientId,
        name: fullName,
        dni: newDni.trim(),
        phone: fullPhone,
        address: newAddress.trim(),
        photoURL: uploadedPhotoUrl,
        ownerId: ownerId,
        createdBy: uid || "anonymous",
        createdAt: new Date().toISOString(),
        date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
        balance: 0,
        routeId: selectedRouteId || "general",
      };

      console.log("[ClientsScreen] Saving client:", clientId);
      await db.collection("clients").doc(clientId).set(newClient);
      
      // Fire-and-forget notification (Non-blocking)
      try {
        addNotification(
          ownerId, 
          "Nuevo Cliente", 
          `${fullName} ha sido registrado exitosamente.`, 
          "new_client"
        );
      } catch (e) {}

      setIsFlying(true); // Trigger premium animation
      setIsModalOpen(false);
      setNewClientName("");
      setNewPhone("");
      setNewDni("");
      setNewAddress("");
      setNewPhotoUri(null);
    } catch (error: any) {
      console.error("[ClientsScreen] handleAddClient CRITICAL Error:", error);
      showAlert({ 
        title: "Error al crear cliente", 
        message: "No se pudo guardar el cliente. Verifique su conexión e intente de nuevo.", 
        type: "error" 
      });
    } finally {
      setIsSaving(false);
    }
  };


  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    if (route && route.params && route.params.openAdd) {
      setIsModalOpen(true);
      navigation.setParams({ openAdd: undefined });
    }

    const targetUid = (profile ? profile.ownerId : undefined) || uid;
    const isCollector = (profile ? profile.role : undefined) === "collector";
    
    // LOCAL DATA LOAD (Nativo Local)
    const loadLocal = async () => {
      const cachedClients = await localDb.getAll("clients_cache_" + targetUid);
      const cachedLoans = await localDb.getAll("loans_cache_" + targetUid);
      if (cachedClients.length > 0) setClients(cachedClients as any);
      if (cachedLoans.length > 0) setLoading(false);
    };
    loadLocal();

    // Listen to Clients
    const q = isCollector 
        ? db.collection("clients").where("ownerId", "==", targetUid).where("createdBy", "==", uid)
        : db.collection("clients").where("ownerId", "==", targetUid);
      
    const unsubscribe = q.onSnapshot((snap) => {
      const data = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setClients(data);
      setLoading(false);
      localDb.saveFullCollection("clients_cache_" + targetUid, data);
    }, (error) => {
      console.error("[ClientsScreen] Firestore Error:", error);
      setLoading(false);
    });

    // INCLUSIVE SYNC: Collectors see ALL loans of THEIR clients
    const unsubLoans = db.collection("loans").where("ownerId", "==", targetUid).onSnapshot((snap) => {
      const balanceMap: Record<string, number> = {};
      const totalAmountMap: Record<string, number> = {};
      const dateMap: Record<string, string> = {};
      const loanIdMap: Record<string, string> = {};
      const statusMap: Record<string, any> = {};
      const activeCountMap: Record<string, number> = {};
      const paidCountMap: Record<string, number> = {};
      const today = getTodayStr();

      // 1. DEDUPLICAR PRÉSTAMOS: Solo nos quedamos con el más reciente por cliente
      const rawLoans = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const dedupedLoans = LoanService.getDeduplicatedLoans(rawLoans);

      const loanMap: any = {};
      const lIdMap: any = {};
      const dMap: any = {};

      dedupedLoans.forEach((loan: any) => {
        const clientId = String(loan.clientId || "").trim();
        if (!clientId) return;

        loanMap[clientId] = loan;
        lIdMap[clientId] = loan.id;
        dMap[clientId] = loan.startDate || "";
      });

      // (Re-using provided variables for logic flow)
      snap.docs.forEach((doc) => {
        try {
          const loan = doc.data();
          const rawClientId = loan.clientId;
          if (!rawClientId) return;
          const clientId = String(rawClientId).trim();

          if (loan.status === "paid") {
            paidCountMap[clientId] = (paidCountMap[clientId] || 0) + 1;
          } else if (loan.status === "active") {
            activeCountMap[clientId] = (activeCountMap[clientId] || 0) + 1;
          }

          totalAmountMap[clientId] = (totalAmountMap[clientId] || 0) + (Number(loan.totalAmount) || 0);

          if (loan.status !== "paid" && loan.status !== "cancelled") {
            const stats = LoanService.calculateLoanStats(loan);
            const balance = stats.remainingBalance;
            
            balanceMap[clientId] = (balanceMap[clientId] || 0) + balance;
            
            let currentStatus = statusMap[clientId] || "up_to_date";

            if (stats.isOverdue) {
              currentStatus = "overdue";
            } else {
              const hasToday = Array.isArray(loan.schedule) && loan.schedule.some((s: any) =>
                s.date === today && s.status === "pending"
              );
              if (hasToday && currentStatus !== "overdue") {
                currentStatus = "pending_today";
              }
            }
            statusMap[clientId] = currentStatus;
          }

          if (!loanIdMap[clientId] || (loan.startDate && (!dateMap[clientId] || loan.startDate > dateMap[clientId]))) {
            dateMap[clientId] = loan.startDate || "";
            loanIdMap[clientId] = doc.id;
          }
        } catch (err) {
          console.error("[ClientsScreen] Error processing loan doc:", doc.id, err);
        }
      });

      setClientBalances(balanceMap);
      setClientTotalAmounts(totalAmountMap);
      setClientLoanDates(dMap);
      setClientActiveLoanIds(lIdMap);
      
      clients.forEach(c => {
        const cid = String(c.id).trim();
        if (statusMap[cid]) return;
        
        if ((activeCountMap[cid] || 0) === 0 && (paidCountMap[cid] || 0) > 0) {
          statusMap[cid] = "paid_premium";
        }
      });
      setClientStatuses(statusMap);

      const lData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      localDb.saveFullCollection("loans_cache_" + targetUid, lData);

      const reputationMap: Record<string, number> = {};
      Object.keys(paidCountMap).forEach(cid => {
        const total = (activeCountMap[cid] || 0) + (paidCountMap[cid] || 0);
        const ratio = (paidCountMap[cid] || 0) / total;
        reputationMap[cid] = Math.max(1, Math.min(5, Math.ceil(ratio * 5) || 3));
      });
      setClientReputations(reputationMap);
    }, (error) => {
      console.error("[ClientsScreen] Loan Sync Error:", error);
    });

    // Load Routes
    const qRoutes = db.collection("routes").where("ownerId", "==", targetUid);
    const unsubRoutes = qRoutes.onSnapshot((snap) => {
      const firestoreRoutes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (snap.docs.length === 0) {
        const defaultRoute = { 
          id: "general", 
          name: "Ruta General", 
          ownerId: targetUid,
          createdAt: new Date().toISOString()
        };
        db.collection("routes").doc("general").set(defaultRoute);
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
  }, [(profile ? profile.ownerId : undefined)]);

  // Derived stats from real data
  const isClientActive = (c: any) => {
    const clientId = String(c.id).trim();
    if ((clientBalances[clientId] ?? 0) > 0) return true;
    
    if (c.status === "ACTIVO" || clientStatuses[clientId] === "paid_premium") return true;

    if (c.createdAt) {
      const createdDate = new Date(c.createdAt);
      const diffDays = (Date.now() - createdDate.getTime()) / (1000 * 3600 * 24);
      if (diffDays < 90) return true; 
    }
    
    return false;
  };

  const activeClients = clients.filter(isClientActive);
  const oldClients = clients.filter(c => !isClientActive(c));
  
  const filteredClients = clients.filter((c) => {
    const name = (c ? c.name : undefined) || "";
    return name.toLowerCase().includes(search.toLowerCase());
  });
  
  const displayedClients = search.trim().length > 0 
    ? filteredClients 
    : (activeTab === "ACTIVOS" ? activeClients : oldClients);

  const totalBalance = Object.keys(clientBalances).reduce((sum, cid) => sum + (clientBalances[cid] || 0), 0);
  const totalFullAmount = Object.keys(clientTotalAmounts).reduce((sum, cid) => sum + (clientTotalAmounts[cid] || 0), 0);

  const openActionSheet = (client: any) => {
    setActionClient(client);
    setIsActionSheetOpen(true);
  };

  const handleDeleteClient = (client: any) => {
    setIsActionSheetOpen(false);
    showAlert({
      title: "⚠ ELIMINAR CLIENTE PERMANENTEMENTE",
      message: `¡ATENCIÓN! ¿Estás seguro de que deseas eliminar a ${client.name}? Esta acción BORRARÁ TODOS los préstamos y abonos de este cliente en la nube. NO SE PUEDE DESHACER.`,
      type: "warning",
      onConfirm: async () => {
        try {
          const targetUid = (profile ? profile.ownerId : undefined) || auth.currentUser?.uid || "unknown";
          
          await LoanService.deleteClient(client.id, targetUid, db);
          
          try {
            await addNotification(
              auth.currentUser?.uid || "",
              "Cliente Eliminado",
              `Se eliminó a ${client.name} y todos sus datos asociados.`,
              "overdue"
            );
          } catch (e) {}
          
          showAlert({ title: "¡Listo!", message: "Cliente y todos sus datos eliminados correctamente.", type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: "Error al eliminar: " + error.message, type: "error" });
        }
      },
    });
  };

  const handleDeleteLoan = (loanId: string, clientName: string) => {
    if (profile?.role === "collector") {
      return showAlert({ 
        title: "Acceso Restringido", 
        message: "Como cobrador, no tienes permisos para eliminar préstamos. Contacta con el administrador.", 
        type: "error" 
      });
    }

    showAlert({
      title: "⚠ ELIMINAR PRÉSTAMO",
      message: `¿Estás seguro de que deseas eliminar permanentemente el préstamo vigente de ${clientName}? Esta acción borrará también todos sus abonos. NO SE PUEDE DESHACER.`,
      type: "warning",
      onConfirm: async () => {
        try {
          await LoanService.deleteLoan(loanId, db);
          
          try {
            await addNotification(
              auth.currentUser?.uid || "",
              "Préstamo Eliminado",
              `Se eliminó el préstamo de ${clientName}.`,
              "overdue"
            );
          } catch (e) {}
          
          showAlert({ title: "¡Listo!", message: "Préstamo eliminado correctamente.", type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: "Error al eliminar préstamo: " + error.message, type: "error" });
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
      quality: 0.3,
      base64: true,
    });
    if (!result.canceled) {
      setEditPhotoUri(`data:image/jpeg;base64,${result.assets[0].base64}`);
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
    setEditLoanDate(new Date());
    setEditLoanFrequency("diario");
    setHasActiveLoanToEdit(false);
    setEditingLoanId(null);

    const clientId = String(client.id).trim();
    const loanId = clientActiveLoanIds[clientId];
    if (loanId) {
      setEditingLoanId(loanId);
      try {
        const loanSnap = await getDoc(doc(db, "loans", loanId));
        if (loanSnap.exists()) {
          const loanData = loanSnap.data();
          let balance = loanData.balance || 0;
          const amount = loanData.amount || 0;
          const interest = loanData.interest || 20;

          if (balance === 0 && amount > 0) {
            balance = amount * (1 + interest / 100);
          }

          setEditLoanBalance(balance.toString());
          setEditLoanAmount(amount.toString());
          setEditLoanInterest(interest.toString());
          setInitialAmount(amount.toString());
          setInitialInterest(interest.toString());
          const instStr = loanData.installments?.toString() || "";
          setEditLoanInstallments(instStr);
          setInitialInstallments(instStr);

          const freq = loanData.frequency || "diario";
          setEditLoanFrequency(freq);
          setInitialFrequency(freq);

          if (loanData.startDate) {
            const sDate = new Date(loanData.startDate);
            setEditLoanDate(sDate);
            setInitialDate(sDate);
          }

          const stats = LoanService.calculateLoanStats(loanData);
          setInitialPaidCount(stats.paidCount);
          setEditIncludeSundays(loanData.includeSundays || false);
          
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

      const balanceNum = parseFloat(editLoanBalance);
      const amountNum = parseFloat(editLoanAmount);
      const interestNum = parseFloat(editLoanInterest);
      const installmentsNum = parseInt(editLoanInstallments);

      const sanitizeData = (obj: any): any => {
        if (Array.isArray(obj)) return obj.map(sanitizeData);
        if (obj !== null && typeof obj === 'object' && !(obj instanceof Date)) {
          return Object.fromEntries(
            Object.entries(obj).map(([k, v]) => [k, sanitizeData(v)])
          );
        }
        if (typeof obj === 'number' && isNaN(obj)) return 0;
        if (obj === undefined) return "";
        return obj;
      };

      if (!isNaN(amountNum) || !isNaN(balanceNum)) {
        const clientId = String(actionClient.id).trim();
        const targetUid = (profile ? profile.ownerId : undefined) || auth.currentUser?.uid;
        let loanId = editingLoanId || clientActiveLoanIds[clientId];
        
        if (!loanId) {
          loanId = await LoanService.findActiveLoanId(clientId, targetUid, db);
        }

        const isNewLoan = !loanId;
        
        if (isNewLoan) {
          loanId = `loan_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        }

        const updateData: any = {
          clientId: String(actionClient.id).trim(),
          clientName: editName,
          ownerId: targetUid,
          updatedAt: new Date().toISOString()
        };

        if (editLoanDate) {
          updateData.startDate = editLoanDate.toISOString();
        }

        if (isNewLoan) {
          updateData.createdAt = new Date().toISOString();
          updateData.createdBy = auth.currentUser?.uid;
        }

        // Only update balance/status if we have a valid number
        if (!isNaN(balanceNum)) {
          updateData.balance = balanceNum;
          updateData.status = (balanceNum > 0) ? "active" : "paid";
        }
        if (!isNaN(amountNum)) updateData.amount = amountNum;
        if (!isNaN(interestNum)) updateData.interest = interestNum;
        if (!isNaN(installmentsNum)) updateData.installments = installmentsNum;

        const termsChanged = 
          editLoanAmount !== initialAmount || 
          editLoanInterest !== initialInterest || 
          editLoanInstallments !== initialInstallments || 
          editLoanFrequency !== initialFrequency ||
          editLoanDate.getTime() !== initialDate.getTime();

        // Only recalculate totals and schedule if terms actually changed
        if (termsChanged) {
          if (!isNaN(amountNum) && !isNaN(interestNum)) {
            const total = amountNum * (1 + interestNum / 100);
            updateData.totalAmount = total;
            updateData.frequency = editLoanFrequency;

            // AUTO-SYNC BALANCE: If the user changed the amount/interest but the balance is 0 or empty,
            // we assume they want the balance to match the new Total.
            if (isNaN(balanceNum) || balanceNum === 0) {
              updateData.balance = total;
              updateData.status = "active";
            }

            if (!isNaN(installmentsNum) && installmentsNum > 0) {
              const instAmount = total / installmentsNum;
              updateData.installmentAmount = instAmount;
              
              // AUTO-CALCULAR CUOTAS PAGADAS: Si la fecha cambió, recalculamos cuántas cuotas
              // deberían estar pagadas hasta hoy automáticamente.
              let effectivePaidCount = initialPaidCount;
              if (editLoanDate.getTime() !== initialDate.getTime()) {
                effectivePaidCount = LoanService.calculatePaidFromDate(
                  editLoanDate, 
                  installmentsNum, 
                  editLoanFrequency, 
                  editIncludeSundays
                );
              }

              // Generate full schedule - Using the calculated paid count
              updateData.schedule = LoanService.generateSchedule(
                editLoanDate,
                installmentsNum,
                editLoanFrequency,
                instAmount,
                effectivePaidCount,
                editIncludeSundays
              );
              
              // Calculate end date
              updateData.endDate = LoanService.calculateEndDate(
                editLoanDate,
                installmentsNum,
                editLoanFrequency
              );
            }
          }
        }

        await db.collection("loans").doc(loanId).set(sanitizeData(updateData), { merge: true });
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
    const clientId = String(client.id).trim();
    const loanId = clientActiveLoanIds[clientId];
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

  const renderClientItem = ({ item, index }: any) => {
    const initial = item.name ? item.name[0].toUpperCase() : "?";
    const clientId = String(item.id).trim();
    const balance = clientBalances[clientId] ?? 0;
    const fullAmount = clientTotalAmounts[clientId] ?? 0;
    const hasActiveLoans = balance > 0;
    const status = clientStatuses[clientId] || "up_to_date";

    const getStatusConfig = () => {
      switch (status) {
        case "overdue":
          return { color: colors.danger, label: "ATRASO", icon: Siren };
        case "pending_today":
          return { color: colors.warning, label: "COBRAR HOY", icon: Clock };
        case "paid_premium":
          return { color: "#10b981", label: "PAGADO PREMIUM", icon: CheckCircle };
        default:
          const isFullyPaid = !hasActiveLoans && (clientTotalAmounts[clientId] || 0) > 0;
          return { 
            color: hasActiveLoans ? colors.primary : (isFullyPaid ? "#10b981" : colors.subtext), 
            label: hasActiveLoans ? "AL DÍA" : (isFullyPaid ? "PAGADO TOTAL" : "SIN DEUDA"),
            icon: hasActiveLoans ? CheckCircle : (isFullyPaid ? CheckCircle : ShieldCheck)
          };
      }
    };

    const statusConfig = getStatusConfig();
    const isNewClient = item.createdAt && (Date.now() - new Date(item.createdAt).getTime()) / (1000 * 3600 * 24) < 7;

    const parseDateSafe = (raw: any) => {
      if (!raw) return "";
      try {
        let d: Date;
        if ((raw ? raw.toDate : undefined)) d = raw.toDate();
        else if (typeof raw === "number") d = new Date(raw);
        else d = new Date(raw);
        if (isNaN(d.getTime())) return "";
        const day = String(d.getDate()).padStart(2, '0');
        const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
        return `${day} ${months[d.getMonth()]}. ${d.getFullYear()}`;
      } catch { return ""; }
    };


    const loanStartRaw = clientLoanDates[clientId];
    const displayDate = parseDateSafe(loanStartRaw) || parseDateSafe(item.createdAt) || item.date || "";

    const stars = clientReputations[clientId] || 3;

    return (
      <Animated.View 
        entering={FadeInDown.delay(index * 50).duration(500)} 
        layout={LinearTransition.springify()}
      >
        <TouchableOpacity 
          style={[styles.card, { borderColor: statusConfig.color + "40" }]}
          onPress={() => openActionSheet(item)}
          activeOpacity={0.7}
        >
          {/* TOP SECTION: Avatar + Name + Balance */}
          <View style={styles.cardHeader}>
            <View style={[styles.avatarBox, { backgroundColor: statusConfig.color + "15", borderColor: statusConfig.color + "30" }]}>
              {item.photoURL ? (
                <Image source={{ uri: item.photoURL }} style={styles.avatarImage} />
              ) : (
                <Text style={[styles.avatarText, { color: statusConfig.color }]}>{initial}</Text>
              )}
              {status === "overdue" && (
                <View style={styles.overdueBadge}>
                  <Siren size={8} color="white" />
                </View>
              )}
            </View>
 
            <View style={styles.mainContent}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.clientName} numberOfLines={1}>{item.name}</Text>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={10} color={s <= stars ? "#f59e0b" : colors.border + "30"} fill={s <= stars ? "#f59e0b" : "transparent"} />
                    ))}
                  </View>
                </View>
                <View style={styles.amountBox}>
                  {fullAmount > 0 ? (
                    <Text style={styles.amountValue}>
                      {localization.currency}{fullAmount.toFixed(2)}
                    </Text>
                  ) : (
                    <Text style={styles.amountValue}>
                      {localization.currency}{balance.toFixed(2)}
                    </Text>
                  )}
                  {fullAmount > 0 && balance > 0 && (
                    <Text style={styles.restanteLabel}>RESTANTE {localization.currency}{balance.toFixed(2)}</Text>
                  )}
                  {fullAmount > 0 && balance <= 0 && (
                    <Text style={[styles.restanteLabel, { color: "#10b981", fontWeight: "900" }]}>✓ CRÉDITO LIQUIDADO</Text>
                  )}
                  <Text style={styles.dateLabel}>{formatShortDate(displayDate)}</Text>
                </View>
              </View>

              <View style={[styles.metaRow, { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 8 }]}>
                <PremiumLabel 
                  text={statusConfig.label}
                  color={statusConfig.color}
                />
                <PremiumLabel 
                  text={item.dni || "S/D"} 
                  icon={ShieldCheck} 
                  color={colors.subtext}
                />
                <PremiumLabel 
                  text={item.phone || "S/T"} 
                  icon={Phone}
                  color={colors.primary}
                />
              </View>
            </View>
          </View>
 
          {/* MIDDLE SECTION: Address */}
          {item.address && (
            <View style={styles.addressContainer}>
              <MapPin size={10} color={colors.subtext} />
              <Text style={styles.addressText} numberOfLines={1}>{item.address}</Text>
            </View>
          )}

          {/* BOTTOM SECTION: Actions */}
          <View style={styles.cardFooter}>
            <View style={styles.footerActions}>
              <TouchableOpacity style={styles.miniActionBtn} onPress={() => {
                const loanId = clientActiveLoanIds[clientId];
                if (loanId) {
                  navigation.navigate("LoanCalendar", { loanId });
                } else {
                  showAlert({ title: "Sin préstamo", message: "Este cliente no tiene un préstamo activo para ver el calendario.", type: "info" });
                }
              }}>
                <CalendarRange size={16} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniActionBtn} onPress={() => {
                if (item.phone) Linking.openURL(`tel:${item.phone.replace(/[^0-9]/g, "")}`);
              }}>
                <PhoneCall size={16} color={colors.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniActionBtn} onPress={() => {
                if (item.phone) {
                  const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
                  const cleanPhone = normalizePhoneForWhatsApp(item.phone);
                  const msg = `Hola ${item.name}, te escribo de PrestaHD Pro.`;
                  Linking.openURL(`whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`).catch(() => {
                    Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`);
                  });
                }
              }}>
                <MessageCircle size={16} color="#4ade80" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniActionBtn} onPress={() => handleViewDisbursementReceipt(item)}>
                <FileText size={16} color={colors.secondary} />
              </TouchableOpacity>
            </View>
 
            <TouchableOpacity 
              style={[styles.manageBtn, { backgroundColor: statusConfig.color + "15", borderColor: statusConfig.color }]}
              onPress={() => openActionSheet(item)}
            >
              <Text style={[styles.manageBtnText, { color: statusConfig.color }]}>GESTIONAR</Text>
              <ArrowRight size={12} color={statusConfig.color} />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );

  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />

      <ScreenHeader 
        title="Centro de Clientes" 
        navigation={navigation}
        rightElement={
          <TouchableOpacity 
            style={[styles.headerCircleBtn, isSearching && { backgroundColor: colors.primary + "20" }]} 
            onPress={() => {
              setIsSearching(!isSearching);
              if (isSearching) setSearch("");
            }}
          >
            {isSearching ? <X size={20} color={colors.primary} /> : <Search size={20} color={colors.text} />}
          </TouchableOpacity>
        }
      />

      {isSearching && (
        <Animated.View entering={FadeInRight} style={[styles.searchBarContainer, { marginTop: 0, paddingBottom: 15 }]}>
          <Search size={18} color={colors.primary} style={{ marginLeft: 15 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por nombre o DNI..."
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
            autoFocus
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")} style={{ padding: 10 }}>
              <X size={16} color={colors.subtext} />
            </TouchableOpacity>
          )}
        </Animated.View>
      )}

      {/* Tabs removed as requested */}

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
            <View style={styles.superSummary}>
              <LinearGradient
                colors={[colors.primary, "#8b5cf6"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.superSummaryGradient}
              >
                <View style={styles.summaryContent}>
                  <View style={styles.summaryLeft}>
                    <Text style={styles.summaryLabel}>SALDO REAL TOTAL</Text>
                    <Text style={styles.summaryValue}>{localization.currency} {totalFullAmount.toLocaleString()}</Text>
                    <Text style={styles.summaryRestante}>RESTANTE: {localization.currency} {totalBalance.toLocaleString()}</Text>
                  </View>
                  <View style={styles.summaryRight}>
                    <View style={styles.miniStat}>
                      <Users size={14} color="rgba(255,255,255,0.8)" />
                      <Text style={styles.miniStatText}>{activeClients.length} Clientes</Text>
                    </View>
                    <View style={styles.miniStat}>
                      <TrendingUp size={14} color="rgba(255,255,255,0.8)" />
                      <Text style={styles.miniStatText}>+12% este mes</Text>
                    </View>
                  </View>
                </View>
              </LinearGradient>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Users size={60} color={colors.border} />
              <Text style={styles.emptyStateTitle}>
                {search.trim().length > 0 ? "Sin resultados" : (activeTab === "ACTIVOS" ? "Sin clientes activos" : "Sin historial")}
              </Text>
              <Text style={styles.emptyStateSub}>
                {search.trim().length > 0 ? "Prueba con otro nombre o DNI" : "Empieza agregando un cliente nuevo"}
              </Text>
            </View>
          }
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={true}
        />
      )}




      {/* Add Client Modal — Compact Redesign */}
      <Modal visible={isModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { minHeight: "75%" }]}>
            <View style={styles.modalHeader}>
              <View style={styles.dragIndicator} />
              <View style={styles.modalHeaderInner}>
                <Text style={styles.modalTitle}>Nuevo Cliente</Text>
                <TouchableOpacity onPress={() => setIsModalOpen(false)} style={styles.closeBtn}>
                  <X size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={{ alignItems: "center", marginBottom: 25 }}>
                <TouchableOpacity onPress={handleSelectPhoto} style={styles.editPhotoContainer}>
                  {newPhotoUri ? (
                    <Image source={{ uri: newPhotoUri }} style={styles.editPhotoImage} />
                  ) : (
                    <View style={styles.editPhotoPlaceholder}>
                      <Camera size={30} color={colors.primary} />
                      <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "800", marginTop: 5 }}>SUBIR FOTO</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.formRow}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>Nombre Completo</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: Juan Pérez"
                    placeholderTextColor={colors.placeholder}
                    value={newClientName}
                    onChangeText={setNewClientName}
                  />
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>DNI / Doc.</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="12345678"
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
                      style={{ paddingHorizontal: 10, justifyContent: 'center', backgroundColor: colors.border + '20' }}
                      onPress={() => {
                        if (!newPhone.startsWith(localization.code)) {
                          setNewPhone(localization.code + " " + newPhone.replace(/[^0-9]/g, ''));
                        }
                      }}
                    >
                      <Text style={{fontSize: 16}}>{localization.flag || "🌎"}</Text>
                    </TouchableOpacity>
                    <TextInput
                      style={styles.phoneInput}
                      placeholder="987 654 321"
                      placeholderTextColor={colors.placeholder}
                      keyboardType="phone-pad"
                      value={newPhone}
                      onChangeText={setNewPhone}
                    />
                  </View>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Dirección</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Calle, Número, Distrito..."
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
                  <ActivityIndicator color={colors.background} />
                ) : (
                  <>
                    <CheckCircle size={20} color={colors.background} />
                    <Text style={styles.compactSubmitText}>REGISTRAR CLIENTE</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Action Sheet: Premium Bottom Sheet ── */}
      <Modal
        visible={isActionSheetOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsActionSheetOpen(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.75)" }}
          activeOpacity={1}
          onPress={() => setIsActionSheetOpen(false)}
        />
        <Animated.View
          entering={FadeInDown}
          style={styles.premiumBottomSheet}
        >
          <View style={styles.sheetHandle} />

          <View style={styles.sheetHeader}>
            <View style={styles.sheetAvatarBox}>
               {(actionClient ? actionClient.photoURL : undefined) ? (
                 <Image source={{ uri: actionClient.photoURL }} style={styles.sheetAvatar} />
               ) : (
                 <Text style={styles.sheetAvatarText}>{(actionClient ? actionClient.name : undefined) ? actionClient.name[0].toUpperCase() : "?"}</Text>
               )}
            </View>
            <View style={styles.sheetHeaderText}>
              <Text style={styles.sheetClientName}>{(actionClient ? actionClient.name : undefined)}</Text>
              <Text style={styles.sheetClientPhone}>{(actionClient ? actionClient.phone : undefined) || "Sin teléfono registrado"}</Text>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
            {[
              { icon: Banknote, label: "Registrar Cobro", sub: "Ir a menú de cuota y pago", color: "#f59e0b", onPress: () => { setIsActionSheetOpen(false); navigation.navigate("Pagos de Hoy", { loanId: clientActiveLoanIds[actionClient?.id] }); } },
              { icon: PlusCircle, label: "Nuevo Préstamo", sub: "Asignar crédito rápido", color: "#00c288", onPress: () => { setIsActionSheetOpen(false); DeviceEventEmitter.emit("openAddLoan", { client: actionClient }); } },
              { icon: ClipboardList, label: "Historial Crediticio", sub: "Ver todos sus préstamos", color: "#00e5ff", onPress: () => { setIsActionSheetOpen(false); navigation.navigate("Main", { screen: "Cards" }); } },
              { icon: Settings, label: "Edición Maestra", sub: "Modificar datos del cliente", color: colors.primary, onPress: () => openEditModal(actionClient) },
              { icon: PhoneCall, label: "Llamada Directa", sub: "Contactar vía celular", color: "#3b82f6", onPress: () => handleCallClient(actionClient) },
              { icon: MessageCircle, label: "WhatsApp Chat", sub: "Abrir conversación", color: "#25d366", onPress: () => {
                setIsActionSheetOpen(false);
                if ((actionClient ? actionClient.phone : undefined)) {
                  const phone = actionClient.phone.replace(/[^0-9]/g, "");
                  const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
                  const cleanPhone = normalizePhoneForWhatsApp(phone);
                  Linking.openURL(`whatsapp://send?phone=${cleanPhone}`);
                }
              }},
              { icon: Trash2, label: "Eliminar Préstamo", sub: "Borrar préstamo vigente", color: "#f87171", onPress: () => {
                setIsActionSheetOpen(false);
                const loanId = clientActiveLoanIds[actionClient?.id];
                if (loanId) {
                  handleDeleteLoan(loanId, actionClient?.name);
                } else {
                  showAlert({ title: "Sin préstamo", message: "Este cliente no tiene un préstamo activo para eliminar.", type: "info" });
                }
              }},
              { icon: Trash2, label: "Eliminar Registro", sub: "Borrar permanentemente", color: "#ef4444", danger: true, onPress: () => handleDeleteClient(actionClient) },
            ].map((option, index) => (
              <TouchableOpacity
                key={index}
                style={styles.sheetOption}
                onPress={option.onPress}
              >
                <View style={[styles.sheetOptionIcon, { backgroundColor: option.color + "15" }]}>
                  <option.icon size={22} color={option.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetOptionLabel, option.danger && { color: "#ef4444" }]}>{option.label}</Text>
                  <Text style={styles.sheetOptionSub}>{option.sub}</Text>
                </View>
                <ArrowRight size={16} color={colors.border} />
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={styles.sheetCancelBtn}
            onPress={() => setIsActionSheetOpen(false)}
          >
            <Text style={styles.sheetCancelText}>Cerrar Menú</Text>
          </TouchableOpacity>
        </Animated.View>
      </Modal>

      {/* ── Edit Client Modal ── */}
      <Modal visible={isEditModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.dragIndicator} />
              <View style={styles.modalHeaderInner}>
                <Text style={styles.modalTitle}>Edición Maestra</Text>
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
                        onChangeText={handleAmountChange}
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
                        onChangeText={handleInterestChange}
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
                      <Text style={styles.inputLabel}>Saldo Total por Cobrar ({localization.currency})</Text>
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


                  {/* PREVIEW CARD */}
                  {editLoanAmount !== "" && (
                    <View style={{
                      backgroundColor: colors.primary + "10",
                      padding: 16,
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: colors.primary + "30",
                      marginBottom: 20,
                      marginTop: 10
                    }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View>
                          <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '900', letterSpacing: 1 }}>TOTAL A COBRAR</Text>
                          <Text style={{ fontSize: 24, fontWeight: '900', color: colors.primary }}>
                            {localization.currency} {(parseFloat(editLoanAmount) * (1 + (parseFloat(editLoanInterest) || 20) / 100)).toFixed(2)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontSize: 11, color: colors.subtext, fontWeight: '700' }}>CUOTA ({editLoanFrequency.toUpperCase()})</Text>
                          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                            {localization.currency} {((parseFloat(editLoanAmount) * (1 + (parseFloat(editLoanInterest) || 20) / 100)) / (parseInt(editLoanInstallments) || 1)).toFixed(2)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  )}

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

      {isFlying && (
        <ClientFlyAnimation onFinish={() => setIsFlying(false)} color={colors.primary} />
      )}
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  // Header Styles
  glassHeader: {
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 20,
    paddingBottom: 20,
    paddingHorizontal: 16,
    zIndex: 100,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  headerCircleBtn: { 
    width: 44, 
    height: 44, 
    borderRadius: 14, 
    backgroundColor: colors.primaryDim, 
    justifyContent: "center", 
    alignItems: "center", 
    borderWidth: 1, 
    borderColor: colors.borderGlow 
  },
  headerTitleBox: { alignItems: "center" },
  headerMainTitle: { color: colors.text, fontSize: 20, fontWeight: "900", letterSpacing: -0.5 },
  headerSubTitle: { color: colors.subtext, fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  
  searchBarContainer: { 
    flexDirection: "row", 
    alignItems: "center", 
    backgroundColor: colors.cardElevated, 
    height: 52, 
    borderRadius: 18, 
    borderWidth: 1, 
    borderColor: colors.border,
    paddingHorizontal: 16,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15, fontWeight: "700", marginLeft: 12 },
  
  // Tab Styles
  modernTabContainer: { paddingHorizontal: 16, marginVertical: 16 },
  modernTabWrapper: { 
    flexDirection: "row", 
    backgroundColor: colors.card, 
    borderRadius: 20, 
    padding: 4, 
    borderWidth: 1, 
    borderColor: colors.border,
    height: 52,
  },
  modernTab: { flex: 1, justifyContent: "center", alignItems: "center", borderRadius: 16 },
  modernTabActive: { backgroundColor: colors.primary, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  modernTabText: { color: colors.subtext, fontSize: 13, fontWeight: "900" },
  modernTabTextActive: { color: colors.onPrimary },

  // Summary Styles
  superSummary: { 
    marginHorizontal: 4, 
    marginBottom: 12, 
    borderRadius: 24, 
    overflow: "hidden", 
    elevation: 10, 
    shadowColor: colors.primary, 
    shadowOffset: { width: 0, height: 10 }, 
    shadowOpacity: 0.4, 
    shadowRadius: 15 
  },
  superSummaryGradient: { padding: 16 },
  summaryContent: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryLabel: { color: "rgba(255,255,255,0.7)", fontSize: 8, fontWeight: "900", letterSpacing: 1.2 },
  summaryValue: { color: "white", fontSize: 22, fontWeight: "900", letterSpacing: -1.0, marginTop: 1 },
  summaryRestante: { color: "rgba(255,255,255,0.8)", fontSize: 9, fontWeight: "800", marginTop: 1 },
  summaryRight: { alignItems: "flex-end", gap: 6 },
  miniStat: { 
    flexDirection: "row", 
    alignItems: "center", 
    gap: 6, 
    backgroundColor: "rgba(255,255,255,0.15)", 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)"
  },
  miniStatText: { color: "white", fontSize: 11, fontWeight: "800" },

  // Unified Card Styles
  card: { 
    backgroundColor: colors.card, 
    marginHorizontal: 4, 
    marginBottom: 12, 
    padding: 16, 
    borderRadius: 24, 
    borderWidth: 1, 
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  avatarBox: { 
    width: 52, 
    height: 52, 
    borderRadius: 16, 
    backgroundColor: colors.cardElevated, 
    justifyContent: "center", 
    alignItems: "center", 
    borderWidth: 1.5, 
    borderColor: colors.borderGlow 
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 15 },
  avatarText: { fontSize: 26, fontWeight: "900", color: colors.primary },
  overdueBadge: { 
    position: "absolute", 
    top: -4, 
    right: -4, 
    backgroundColor: colors.danger, 
    width: 18, 
    height: 18, 
    borderRadius: 9, 
    justifyContent: "center", 
    alignItems: "center", 
    borderWidth: 2, 
    borderColor: colors.card 
  },
  
  mainContent: { flex: 1 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 },
  clientName: { fontSize: 22, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  starsRow: { flexDirection: "row", gap: 4 },
  
  amountBox: { alignItems: "flex-end" },
  amountValue: { fontSize: 24, fontWeight: "900", color: colors.text, letterSpacing: -0.8 },
  fullAmountLabel: { fontSize: 9, fontWeight: "900", color: colors.primary, marginBottom: 2 },
  restanteLabel: { fontSize: 10, fontWeight: "800", color: colors.subtext, marginTop: 1, letterSpacing: 0.2 },
  dateLabel: { fontSize: 11, fontWeight: "700", color: colors.subtext, marginTop: 4 },

  metaRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 8 },
  compactPill: { },
  
  addressContainer: { 
    flexDirection: "row", 
    alignItems: "center", 
    gap: 6, 
    marginTop: 12, 
    padding: 10, 
    backgroundColor: colors.background, 
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border + "40"
  },
  addressText: { fontSize: 11, color: colors.subtext, fontWeight: "700", flex: 1 },

  cardFooter: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    borderTopWidth: 1, 
    borderTopColor: colors.separator, 
    paddingTop: 14, 
    marginTop: 14 
  },
  footerActions: { flexDirection: "row", gap: 10 },
  miniActionBtn: { 
    width: 38, 
    height: 38, 
    borderRadius: 12, 
    backgroundColor: colors.cardElevated, 
    justifyContent: "center", 
    alignItems: "center", 
    borderWidth: 1, 
    borderColor: colors.border 
  },
  
  manageBtn: { 
    flexDirection: "row", 
    alignItems: "center", 
    gap: 8, 
    paddingHorizontal: 12, 
    paddingVertical: 7, 
    borderRadius: 10, 
    borderWidth: 1.2,
    backgroundColor: colors.primary + "10",
    borderColor: colors.primary,
  },
  manageBtnText: { fontSize: 10, fontWeight: "900", color: colors.primary, letterSpacing: 0.3 },

  // Empty State Styles
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", marginTop: 80, paddingHorizontal: 40 },
  emptyStateTitle: { color: colors.text, fontSize: 20, fontWeight: "900", marginTop: 24, letterSpacing: -0.5 },
  emptyStateSub: { color: colors.subtext, fontSize: 15, textAlign: "center", marginTop: 10, fontWeight: "700", lineHeight: 22 },

  // Modal & Other Styles
  scrollContent: { paddingBottom: 140 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  modalContent: { 
    backgroundColor: colors.background, 
    borderTopLeftRadius: 40, 
    borderTopRightRadius: 40, 
    minHeight: "75%", 
    padding: 24, 
    borderWidth: 1, 
    borderColor: colors.border, 
    borderBottomWidth: 0 
  },
  dragIndicator: { width: 40, height: 5, backgroundColor: colors.border, borderRadius: 5, alignSelf: "center", marginBottom: 20 },
  modalHeaderInner: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  closeBtn: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: colors.cardElevated, 
    justifyContent: "center", 
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border
  },
  modalTitle: { color: colors.text, fontSize: 26, fontWeight: "900", letterSpacing: -1.2 },
  modalBody: { flex: 1 },
  inputGroup: { marginBottom: 20 },
  inputLabel: { color: colors.subtext, fontSize: 13, fontWeight: "900", marginBottom: 8, marginLeft: 4, letterSpacing: 0.5 },
  input: { 
    backgroundColor: colors.cardElevated, 
    borderRadius: 18, 
    height: 56, 
    paddingHorizontal: 16, 
    color: colors.text, 
    fontSize: 16, 
    borderWidth: 1, 
    borderColor: colors.border, 
    justifyContent: 'center',
    fontWeight: "700"
  },
  submitButton: { 
    backgroundColor: colors.primary, 
    height: 64, 
    borderRadius: 20, 
    alignItems: "center", 
    justifyContent: "center", 
    marginTop: 20, 
    marginBottom: 40,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  submitButtonText: { color: colors.onPrimary, fontSize: 18, fontWeight: "900", letterSpacing: 0.5 },
  
  routeSelectorContainer: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 6 },
  routeBadge: { 
    paddingHorizontal: 16, 
    paddingVertical: 12, 
    borderRadius: 14, 
    backgroundColor: colors.card, 
    borderWidth: 1, 
    borderColor: colors.border 
  },
  routeBadgeActive: { backgroundColor: colors.primary + "15", borderColor: colors.primary },
  routeBadgeText: { color: colors.subtext, fontSize: 13, fontWeight: "900" },
  routeBadgeTextActive: { color: colors.primary },

  editPhotoContainer: { 
    width: 140, 
    height: 140, 
    borderRadius: 32, 
    backgroundColor: colors.cardElevated, 
    borderWidth: 2, 
    borderColor: colors.primary, 
    padding: 4, 
    position: "relative",
    alignSelf: "center",
    marginBottom: 24,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6
  },
  editPhotoImage: { width: "100%", height: "100%", borderRadius: 28 },
  editPhotoPlaceholder: { flex: 1, justifyContent: "center", alignItems: "center", borderRadius: 28 },
  editPhotoBadge: { 
    position: "absolute", 
    bottom: -8, 
    right: -8, 
    backgroundColor: colors.primary, 
    width: 40, 
    height: 40, 
    borderRadius: 14, 
    justifyContent: "center", 
    alignItems: "center", 
    borderWidth: 4, 
    borderColor: colors.background 
  },
  
  editLoanSection: { marginTop: 10, paddingTop: 24, borderTopWidth: 1, borderTopColor: colors.separator },
  sectionDividerTitle: { color: colors.primary, fontSize: 12, fontWeight: "900", letterSpacing: 2, marginBottom: 20, textAlign: "center" },
  compactForm: { gap: 18 },
  formRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  compactInput: { 
    backgroundColor: colors.cardElevated, 
    borderRadius: 14, 
    height: 52, 
    paddingHorizontal: 16, 
    color: colors.text, 
    fontSize: 15, 
    borderWidth: 1, 
    borderColor: colors.border,
    fontWeight: "700"
  },
  phoneInputRow: { 
    flexDirection: "row", 
    backgroundColor: colors.cardElevated, 
    borderRadius: 14, 
    height: 52, 
    borderWidth: 1, 
    borderColor: colors.border, 
    overflow: "hidden" 
  },
  phoneInput: { flex: 1, height: "100%", paddingHorizontal: 12, color: colors.text, fontSize: 15, fontWeight: "700" },
  compactSubmitBtn: { 
    flexDirection: "row", 
    backgroundColor: colors.primary, 
    height: 60, 
    borderRadius: 18, 
    justifyContent: "center", 
    alignItems: "center", 
    marginTop: 10, 
    gap: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6
  },
  compactSubmitText: { color: colors.onPrimary, fontSize: 16, fontWeight: "900", letterSpacing: 0.5 },

  // Guide Styles
  guideOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", justifyContent: "center", alignItems: "center", padding: 24 },
  guideCard: { backgroundColor: colors.card, width: "100%", padding: 32, borderRadius: 40, alignItems: "center", borderWidth: 1, borderColor: colors.primary + "40" },
  guideIconBox: { width: 72, height: 72, borderRadius: 24, backgroundColor: colors.primary + "15", justifyContent: "center", alignItems: "center", marginBottom: 24 },
  guideTitle: { color: colors.text, fontSize: 26, fontWeight: "900", marginBottom: 16, textAlign: "center", letterSpacing: -1 },
  guideText: { color: colors.subtext, fontSize: 17, textAlign: "center", lineHeight: 26, marginBottom: 32, fontWeight: "600" },
  guideDots: { flexDirection: "row", gap: 10, marginBottom: 32 },
  guideDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border },
  guideDotActive: { width: 28, backgroundColor: colors.primary },
  guideButton: { flexDirection: "row", backgroundColor: colors.primary, width: "100%", height: 60, borderRadius: 20, justifyContent: "center", alignItems: "center" },
  guideButtonText: { color: colors.onPrimary, fontSize: 18, fontWeight: "900" },

  // Premium Bottom Sheet Styles
  premiumBottomSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 44,
    borderTopRightRadius: 44,
    padding: 24,
    maxHeight: "85%",
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1.5,
    borderColor: colors.primaryGlow,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 20,
  },
  sheetHandle: { width: 44, height: 6, backgroundColor: colors.border, borderRadius: 3, alignSelf: "center", marginBottom: 24 },
  sheetHeader: { 
    flexDirection: "row", 
    alignItems: "center", 
    marginBottom: 28, 
    backgroundColor: colors.background, 
    padding: 18, 
    borderRadius: 24, 
    borderWidth: 1, 
    borderColor: colors.border 
  },
  sheetAvatarBox: { 
    width: 60, 
    height: 60, 
    borderRadius: 18, 
    backgroundColor: colors.primaryDim, 
    justifyContent: "center", 
    alignItems: "center", 
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: colors.borderGlow
  },
  sheetAvatar: { width: "100%", height: "100%" },
  sheetAvatarText: { color: colors.primary, fontSize: 26, fontWeight: "900" },
  sheetHeaderText: { marginLeft: 16, flex: 1 },
  sheetClientName: { color: colors.text, fontSize: 20, fontWeight: "900", letterSpacing: -0.5 },
  sheetClientPhone: { color: colors.subtext, fontSize: 13, fontWeight: "700", marginTop: 2 },
  
  sheetOption: { 
    flexDirection: "row", 
    alignItems: "center", 
    paddingVertical: 14, 
    borderBottomWidth: 1, 
    borderBottomColor: colors.separator 
  },
  sheetOptionIcon: { 
    width: 48, 
    height: 48, 
    borderRadius: 16, 
    justifyContent: "center", 
    alignItems: "center", 
    marginRight: 16,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border
  },
  sheetOptionLabel: { color: colors.text, fontSize: 16, fontWeight: "900" },
  sheetOptionSub: { color: colors.subtext, fontSize: 12, fontWeight: "700", marginTop: 2 },
  
  sheetCancelBtn: { 
    marginTop: 24, 
    height: 60, 
    borderRadius: 20, 
    backgroundColor: colors.dangerDim, 
    justifyContent: "center", 
    alignItems: "center", 
    borderWidth: 1, 
    borderColor: colors.danger + "40" 
  },
  sheetCancelText: { color: colors.danger, fontSize: 16, fontWeight: "900", letterSpacing: 0.5 },
});
