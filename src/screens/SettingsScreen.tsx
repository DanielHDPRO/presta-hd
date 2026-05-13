import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  StatusBar,
  Linking,
  Image,
} from "react-native";
import {
  User,
  LogOut,
  Shield,
  ShieldCheck,
  Zap,
  Bell,
  Info,
  ChevronRight,
  Database,
  Menu,
  X,
  LayoutTemplate,
  CheckCircle,
  Circle,
  CreditCard,
  BarChart3,
  Calculator,
  History,
  ClipboardList,
  LayoutDashboard,
  Users,
  AlertCircle,
  PlusCircle,
  Search,
  Settings,
  Star,
  Home,
  Wallet,
  UserCog,
  Globe,
  Crown,
  Gift,
  Fingerprint,
  Lock,
  RefreshCcw,
} from "lucide-react-native";
import { setupNotificationChannels, requestNotificationPermissions, scheduleLocalNotification } from "../services/NotificationService";
import { ScreenHeader } from "../components/ScreenHeader";
import { LinearGradient } from "expo-linear-gradient";

const ICON_MAP: any = {
  LayoutDashboard, CreditCard, Users, BarChart3, Calculator, 
  AlertCircle, ClipboardList, History, Wallet, PlusCircle,
  Search, Bell, Settings, UserCog, Star, Home
};
import { useAuth } from "../contexts/AuthContext";
import { useAlert } from "../contexts/AlertContext";
import { db } from "../firebase";
import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";
import { useTheme } from "../contexts/ThemeContext";
import { Moon, Sun, Smartphone, Languages } from "lucide-react-native";
import { useLanguage } from "../contexts/LanguageContext";
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

export const SettingsScreen = ({ navigation }: any) => {
  const { theme, mode, setMode, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { profile, logout } = useAuth();
  const { showAlert } = useAlert();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editName, setEditName] = useState(profile?.name || "");
  const [isSaving, setIsSaving] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);

  // Tab Customization State
  const [isTabModalOpen, setIsTabModalOpen] = useState(false);
  const [tempConfig, setTempConfig] = useState<any[]>([]);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  
  const AVAILABLE_SCREENS = [
    { id: "Dashboard", label: "Inicio", defaultIcon: "LayoutDashboard" },
    { id: "Clients", label: "Clientes", defaultIcon: "Users" },
    { id: "Cashflow", label: "Caja", defaultIcon: "BarChart3" },
    { id: "Simulator", label: "Simulador", defaultIcon: "Calculator" },
    { id: "Overdue", label: "Retrasos", defaultIcon: "AlertCircle" },
    { id: "Cards", label: "Tarjetas", defaultIcon: "ClipboardList" },
    { id: "History", label: "Historial", defaultIcon: "History" },
  ];

  const AVAILABLE_ICONS = [
    "LayoutDashboard", "CreditCard", "Users", "BarChart3", "Calculator", 
    "AlertCircle", "ClipboardList", "History", "Wallet", "PlusCircle",
    "Search", "Bell", "Settings", "UserCog", "Star", "Home"
  ];

  useEffect(() => {
    const loadConfig = async () => {
      const saved = await AsyncStorage.getItem("userTabConfig");
      if (saved) {
        setTempConfig(JSON.parse(saved));
      } else {
        // Default config
        setTempConfig([
          { screenId: "Dashboard", icon: "LayoutDashboard" },
          { screenId: "Clients", icon: "Users" },
          { screenId: "Overdue", icon: "AlertCircle" },
          { screenId: "Cards", icon: "ClipboardList" },
        ]);
      }
    };
    loadConfig();
  }, []);

  const updateSlot = (index: number, field: string, value: string) => {
    const newConfig = [...tempConfig];
    newConfig[index] = { ...newConfig[index], [field]: value };
    setTempConfig(newConfig);
  };

  const saveTabCustomization = async () => {
    await AsyncStorage.setItem("userTabConfig", JSON.stringify(tempConfig));
    // Also save simple array for backward compatibility or simple lookups
    const screenIds = tempConfig.map(c => c.screenId);
    await AsyncStorage.setItem("userCustomTabs", JSON.stringify(screenIds));
    
    DeviceEventEmitter.emit("updateTabs");
    showAlert({
      title: "¡Éxito!",
      message: "Navegación personalizada guardada correctamente.",
      type: "success"
    });
    setIsTabModalOpen(false);
  };

  const forceResync = async () => {
    showAlert({
      title: "Sincronización Forzada",
      message: "¿Deseas limpiar el cache local y re-sincronizar todos los datos con el servidor? Esto puede tardar unos segundos.",
      type: "info",
      onConfirm: async () => {
        setIsSaving(true);
        try {
          // Limpiar caches específicos si existen
          const keys = await AsyncStorage.getAllKeys();
          const toDelete = keys.filter(k => k.includes("cache") || k.includes("stats"));
          if (toDelete.length > 0) await AsyncStorage.multiRemove(toDelete);
          
          // Emitir evento global de actualización
          DeviceEventEmitter.emit("forceRefreshData");
          
          setTimeout(() => {
            setIsSaving(false);
            showAlert({
              title: "Sincronización Exitosa",
              message: "Todos los datos han sido refrescados desde la nube.",
              type: "success"
            });
          }, 1500);
        } catch (e) {
          setIsSaving(false);
          showAlert({ title: "Error", message: "No se pudo completar la sincronización.", type: "error" });
        }
      }
    });
  };

  // Security State
  const [hasPin, setHasPin] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [isBiometricsSupported, setIsBiometricsSupported] = useState(false);
  const [isBiometricsEnabled, setIsBiometricsEnabled] = useState(false);

  // Password Change State
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const { updateUserPassword } = useAuth();

  // Localization State
  const [isCountryModalOpen, setIsCountryModalOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<any>(null);

  const COUNTRIES = [
    { id: "PE", name: "Perú", code: "+51", currency: "S/.", flag: "🇵🇪" },
    { id: "CO", name: "Colombia", code: "+57", currency: "$", flag: "🇨🇴" },
    { id: "MX", name: "México", code: "+52", currency: "$", flag: "🇲🇽" },
    { id: "EC", name: "Ecuador", code: "+593", currency: "$", flag: "🇪🇨" },
    { id: "CL", name: "Chile", code: "+56", currency: "$", flag: "🇨🇱" },
    { id: "BO", name: "Bolivia", code: "+591", currency: "Bs", flag: "🇧🇴" },
    { id: "ES", name: "España", code: "+34", currency: "€", flag: "es" },
    { id: "US", name: "USA", code: "+1", currency: "$", flag: "🇺🇸" },
    { id: "AR", name: "Argentina", code: "+54", currency: "$", flag: "🇦🇷" },
    { id: "DO", name: "Rep. Dominicana", code: "+1", currency: "RD$", flag: "🇩🇴" },
    { id: "GT", name: "Guatemala", code: "+502", currency: "Q", flag: "🇬🇹" },
    { id: "HN", name: "Honduras", code: "+504", currency: "L", flag: "🇭🇳" },
    { id: "SV", name: "El Salvador", code: "+503", currency: "$", flag: "🇸🇻" },
    { id: "PY", name: "Paraguay", code: "+595", currency: "Gs", flag: "🇵🇾" },
    { id: "UY", name: "Uruguay", code: "+598", currency: "$", flag: "🇺🇾" },
  ];

  useEffect(() => {
    const loadSettings = async () => {
      const savedPin = await AsyncStorage.getItem("userAppPin");
      setHasPin(!!savedPin);

      const savedCountry = await AsyncStorage.getItem("userCountry");
      if (savedCountry) {
        setSelectedCountry(JSON.parse(savedCountry));
      } else {
        setSelectedCountry(COUNTRIES[0]); // Default Peru
      }

      // Biometrics check
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      setIsBiometricsSupported(hasHardware && isEnrolled);

      const enabled = await AsyncStorage.getItem("userBiometricsEnabled");
      setIsBiometricsEnabled(enabled === "true");
    };
    loadSettings();
  }, []);

  const handleSelectCountry = async (country: any) => {
    setSelectedCountry(country);
    await AsyncStorage.setItem("userCountry", JSON.stringify(country));
    DeviceEventEmitter.emit("updateLocalization");
    setIsCountryModalOpen(false);
    showAlert({
      title: "País Actualizado",
      message: `Ahora la app usará ${country.currency} y el código ${country.code}.`,
      type: "success"
    });
  };

  const handleUpdateProfile = async () => {
    if (!editName.trim()) {
      showAlert({ title: "Error", message: "El nombre no puede estar vacío", type: "error" });
      return;
    }
    setIsSaving(true);
    try {
      if (!profile?.uid) throw new Error("ID de usuario no encontrado");
      await setDoc(
        doc(db, "users", profile.uid),
        { name: editName },
        { merge: true },
      );
      showAlert({
        title: "Perfil Actualizado",
        message: "Tu nombre ha sido cambiado con éxito.",
        type: "success"
      });
      setIsModalOpen(false);
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePin = async () => {
    if (pin.length !== 4) {
      showAlert({ title: "Error", message: "El PIN debe ser de 4 dígitos.", type: "error" });
      return;
    }
    await AsyncStorage.setItem("userAppPin", pin);
    setHasPin(true);
    setIsPinModalOpen(false);
    showAlert({
      title: "PIN Configurado",
      message: "Tu acceso ahora está protegido.",
      type: "success"
    });
  };

  const handleRemovePin = async () => {
    showAlert({
      title: "Eliminar PIN",
      message: "¿Estás seguro de que deseas desactivar la seguridad por PIN? Esto también desactivará el acceso por huella.",
      type: "info",
      onConfirm: async () => {
        await AsyncStorage.removeItem("userAppPin");
        await AsyncStorage.removeItem("userBiometricsEnabled");
        await SecureStore.deleteItemAsync("user_email");
        await SecureStore.deleteItemAsync("user_password");
        setHasPin(false);
        setIsBiometricsEnabled(false);
        showAlert({
          title: "Seguridad Desactivada",
          message: "Se ha eliminado el PIN y la huella de acceso.",
          type: "success"
        });
      }
    });
  };

  const handleToggleBiometrics = async () => {
    try {
      if (!hasPin) {
        showAlert({ 
          title: "PIN Requerido", 
          message: "Para activar el acceso por huella, primero debes configurar un PIN de seguridad.", 
          type: "warning" 
        });
        return;
      }

      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const supportedTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();
      
      console.log("Biometric Check:", { hasHardware, isEnrolled, supportedTypes });

      if (!hasHardware) {
        showAlert({ title: "Sin Hardware", message: "Tu dispositivo no cuenta con sensor de huella o biometría.", type: "error" });
        return;
      }

      if (!isEnrolled) {
        showAlert({ title: "Sin Huellas", message: "No tienes huellas registradas en los ajustes de tu sistema Android.", type: "warning" });
        return;
      }

      if (!isBiometricsEnabled) {
        // Activating: need to authenticate first to "confirm"
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: "Confirma tu identidad para activar la huella",
          cancelLabel: "Cancelar",
          fallbackLabel: "Usar PIN",
          disableDeviceFallback: false,
        });

        if (result.success) {
          await AsyncStorage.setItem("userBiometricsEnabled", "true");
          setIsBiometricsEnabled(true);
          showAlert({ title: "Huella Activada", message: "Ahora puedes entrar con tu huella. Asegúrate de haber iniciado sesión con contraseña al menos una vez.", type: "success" });
        } else {
          console.log("Authentication failed:", result);
        }
      } else {
        // Deactivating
        await AsyncStorage.removeItem("userBiometricsEnabled");
        await SecureStore.deleteItemAsync("user_email");
        await SecureStore.deleteItemAsync("user_password");
        setIsBiometricsEnabled(false);
        showAlert({ title: "Huella Desactivada", message: "Ya no se solicitará la huella.", type: "success" });
      }
    } catch (error: any) {
      console.error("handleToggleBiometrics error:", error);
      showAlert({ title: "Error", message: "Ocurrió un error al intentar configurar la biometría: " + error.message, type: "error" });
    }
  };

  const handleChangePassword = async () => {
    if (newPass.length < 6) {
      showAlert({ title: "Error", message: "La contraseña debe tener al menos 6 caracteres.", type: "error" });
      return;
    }
    if (newPass !== confirmPass) {
      showAlert({ title: "Error", message: "Las contraseñas no coinciden.", type: "error" });
      return;
    }

    setIsSaving(true);
    try {
      await updateUserPassword(newPass);
      showAlert({ title: "Éxito", message: "Contraseña actualizada correctamente.", type: "success" });
      setIsPassModalOpen(false);
      setNewPass("");
      setConfirmPass("");
    } catch (e: any) {
      showAlert({ title: "Error", message: "Error al cambiar contraseña. Es posible que debas cerrar sesión y volver a entrar para realizar esta acción.", type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    showAlert({
      title: "Cerrar Sesión",
      message: "¿Estás seguro de que deseas salir?",
      type: "warning",
      buttons: [
        {
          text: "Sí, cerrar sesión",
          style: "destructive",
          onPress: logout,
        },
        { text: "Cancelar", style: "cancel" },
      ],
    });
  };

  const handlePremiumPress = () => {
    showAlert({
      title: "Membresía & Soporte",
      message: "¿Qué acción deseas realizar?",
      type: "info",
      buttons: [
        {
          text: "Ver Planes PRO",
          style: "default",
          onPress: () => navigation.navigate("Membership"),
        },
        {
          text: "Soporte WhatsApp",
          style: "default",
          onPress: () => {
            const url = `whatsapp://send?phone=51993857248&text=${encodeURIComponent("Hola, necesito ayuda con la aplicación PrestaHD Pro")}`;
            Linking.openURL(url).catch(() =>
              showAlert({ title: "Error", message: "WhatsApp no está instalado", type: "error" })
            );
          },
        },
        { text: "Cancelar", style: "cancel" },
      ],
    });
  };

  const calculateRemainingTime = () => {
    const expiryDateStr = profile?.subscriptionExpiresAt || profile?.subscriptionExpiry;
    if (!expiryDateStr) return null;
    const now = new Date();
    const expiry = new Date(expiryDateStr);
    const diffTime = expiry.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) return "Expirado";
    if (diffDays > 30) {
      const months = Math.floor(diffDays / 30);
      return `${months} ${months === 1 ? "mes" : "meses"} restantes`;
    }
    return `${diffDays} ${diffDays === 1 ? "día" : "días"} restantes`;
  };

  const SettingItem = ({
    icon: Icon,
    label,
    value,
    onPress,
    color = "#6b7280",
  }: any) => (
    <TouchableOpacity style={[styles.item, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={onPress}>
      <View style={[styles.iconContainer, { backgroundColor: `${color}15` }]}>
        <Icon size={20} color={color} />
      </View>
      <View style={styles.itemContent}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        {value && <Text style={[styles.value, { color: colors.subtext }]}>{value}</Text>}
      </View>
      <ChevronRight size={20} color={colors.border} />
    </TouchableOpacity>
  );

  const handleTestNotification = async () => {
    try {
      await setupNotificationChannels();
      const granted = await requestNotificationPermissions();
      if (!granted) {
        showAlert({
          title: "Permiso Denegado",
          message: "No tienes permisos de notificación. Por favor, actívalos en Ajustes > Aplicaciones > PrestaHD > Notificaciones.",
          type: "error"
        });
        return;
      }
      
      // Schedule for 1 second later
      const id = await scheduleLocalNotification(
        "🔔 Notificaciones Activas",
        "¡Excelente! Toca aquí para ver tu historial de alertas.",
        1,
        { screen: "Notifications" }
      );
      
      if (id) {
        showAlert({
          title: "Prueba Enviada",
          message: "Recibirás una notificación de prueba en 1 segundo. Si no llega, verifica que el modo 'No Molestar' esté desactivado.",
          type: "success"
        });
      } else {
        showAlert({
          title: "Error de Motor",
          message: "El motor de notificaciones no pudo programar la alerta. Reinicia la app e intenta de nuevo.",
          type: "error"
        });
      }
    } catch (error) {
      console.log("Error testing notifications:", error);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader 
        title={t('settings') || "Configuración"} 
        navigation={navigation}
        rightElement={
          <TouchableOpacity onPress={() => {}}>
            <Bell size={22} color={colors.text} />
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.profileSection}>
          <View style={[styles.avatar, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "40", overflow: 'hidden' }]}>
            {profile?.photoURL ? (
              <Image source={{ uri: profile.photoURL }} style={{ width: '100%', height: '100%' }} />
            ) : (
              <Text style={[styles.avatarText, { color: colors.primary }]}>
                {profile?.name?.[0]?.toUpperCase() || "U"}
              </Text>
            )}
          </View>
          <Text style={[styles.userName, { color: colors.text }]}>{profile?.name || "Usuario"}</Text>
          <Text style={[styles.userEmail, { color: colors.subtext }]}>{profile?.email}</Text>
          {(() => {
            const remainingTime = calculateRemainingTime();
            const isExpired = remainingTime === "Expirado";
            const isPro = profile?.isPro;
             const badgeColor = isExpired ? "#ef4444" : (isPro ? "#00e5ff" : "#f59e0b");
             const badgeText = isExpired ? "PLAN EXPIRADO" : (isPro ? "PLAN PREMIUM" : "MODO PRUEBA");
            
            // Show the large premium banner if the user is in trial mode
            const isAdmin = profile?.role === "admin";

            // If Admin, Pro, or in Trial, show a relevant premium banner
            if (isAdmin || isPro || (!isExpired && !isPro)) {
               const bannerConfig = isAdmin ? {
                 colors: ['#6366f1', '#a855f7'], // Indigo to Purple
                 icon: Crown,
                 badgeText: "MODO DIOS",
                 title: "Modo Dios Activado",
                 sub: "Control total del sistema",
                 shadow: "#a855f7"
               } : isPro ? {
                 colors: ['#f59e0b', '#d97706'], // Gold to Amber
                 icon: ShieldCheck,
                 badgeText: "PLAN PREMIUM",
                 title: "Suscripción Activa",
                 sub: "Funciones Pro habilitadas",
                 shadow: "#d97706"
               } : {
                 colors: ['#ff6b00', '#ff006a'], // Orange to Pink (Trial)
                 icon: Zap,
                 badgeText: remainingTime ? remainingTime.toUpperCase() : "PRUEBA GRATIS",
                 title: "Modo Prueba Activo",
                 sub: "Disfruta de las funciones Pro",
                 shadow: "#ff006a"
               };

               const Icon = bannerConfig.icon;

               return (
                 <TouchableOpacity 
                   style={{ marginTop: 20, width: '100%', paddingHorizontal: 0 }}
                   onPress={handlePremiumPress}
                   activeOpacity={0.9}
                 >
                   <LinearGradient
                     colors={bannerConfig.colors}
                     start={{ x: 0, y: 0 }}
                     end={{ x: 1, y: 0 }}
                     style={{
                       borderRadius: 16,
                       padding: 16,
                       flexDirection: 'row',
                       alignItems: 'center',
                       shadowColor: bannerConfig.shadow,
                       shadowOffset: { width: 0, height: 4 },
                       shadowOpacity: 0.3,
                       shadowRadius: 10,
                       elevation: 8,
                     }}
                   >
                     <View style={{
                       width: 48,
                       height: 48,
                       borderRadius: 24,
                       backgroundColor: 'rgba(255,255,255,0.25)',
                       justifyContent: 'center',
                       alignItems: 'center',
                       marginRight: 14
                     }}>
                       <Icon size={24} color="#ffffff" />
                     </View>
                     
                     <View style={{ flex: 1 }}>
                       <View style={{ marginBottom: 6 }}>
                         <PremiumLabel 
                           text={bannerConfig.badgeText} 
                           color="#ffffff" 
                           icon={Gift} 
                           iconSize={12}
                         />
                       </View>
                       <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '900', letterSpacing: 0.2 }}>{bannerConfig.title}</Text>
                       <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 1 }}>{bannerConfig.sub}</Text>
                     </View>
                     
                     <View style={{
                       width: 36,
                       height: 36,
                       borderRadius: 18,
                       backgroundColor: 'rgba(255,255,255,0.15)',
                       justifyContent: 'center',
                       alignItems: 'center',
                     }}>
                       <ChevronRight size={20} color="#ffffff" />
                     </View>
                   </LinearGradient>
                 </TouchableOpacity>
               );
            }
            
            return (
              <View style={{ marginTop: 15, alignSelf: 'center' }}>
                <PremiumLabel 
                  text={`${badgeText} ${remainingTime && !isExpired ? `| ${remainingTime.toUpperCase()}` : ""}`}
                  color={badgeColor}
                />
              </View>
            );
          })()}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.subtext }]}>{t('Licencia')}</Text>
          <SettingItem
            icon={Crown}
            label={t('membership_support')}
            value={t('membership_sub')}
            color="#facc15"
            onPress={handlePremiumPress}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.subtext }]}>{t('account')}</Text>
          <SettingItem
            icon={User}
            label={t('profile')}
            value={t('edit')}
            onPress={() => {
              setEditName(profile?.name || "");
              setIsModalOpen(true);
            }}
          />
          <SettingItem
            icon={Moon}
            label={t('theme')}
            value={mode === "light" ? "Modo Claro" : mode === "dark" ? "Modo Oscuro" : "Sistema"}
            color={colors.primary}
            onPress={() => setIsThemeModalOpen(true)}
          />
          <SettingItem
            icon={Languages}
            label={t('language')}
            value={language === 'es' ? 'Español' : 'English'}
            color="#ec4899"
            onPress={() => setIsLanguageModalOpen(true)}
          />
          <SettingItem
            icon={Globe}
            label="País y Moneda"
            value={selectedCountry ? `${selectedCountry.flag} ${selectedCountry.name} (${selectedCountry.currency})` : "Seleccionar"}
            color="#3b82f6"
            onPress={() => setIsCountryModalOpen(true)}
          />
          <SettingItem
            icon={Shield}
            label={t('security')}
            value={hasPin ? "PIN Activado" : "Configurar PIN"}
            color={hasPin ? colors.primary : colors.subtext}
            onPress={() => (hasPin ? handleRemovePin() : setIsPinModalOpen(true))}
          />
          <SettingItem
            icon={Lock}
            label="Cambiar Contraseña"
            value="Actualizar acceso a la app"
            color="#f97316"
            onPress={() => setIsPassModalOpen(true)}
          />
          <SettingItem
            icon={Fingerprint}
            label="Acceso por Huella"
            value={isBiometricsEnabled ? "Activado" : "Desactivado"}
            color={isBiometricsEnabled ? "#10b981" : colors.subtext}
            onPress={handleToggleBiometrics}
          />
          <SettingItem
            icon={Bell}
            label={t('notifications')}
            value="Probar si las alertas funcionan"
            color="#00e5ff"
            onPress={handleTestNotification}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.subtext }]}>{t('system')}</Text>
          <SettingItem
            icon={LayoutTemplate}
            label={t('customize_menu')}
            value={t('customize_sub')}
            color="#8b5cf6"
            onPress={() => setIsTabModalOpen(true)}
          />
          <SettingItem
            icon={Database}
            label={t('database')}
            value={t('database_sub')}
            color={colors.accent}
            onPress={() => navigation.navigate("Database")}
          />
          <SettingItem
            icon={Info}
            label={t('about')}
            value={t('version')}
            onPress={() =>
              showAlert({
                title: "PrestaHD Pro",
                message: "Version 1.0.0 Native\nDesigned for flawless financial management.\n\nSupport: flyershdpro@gmail.com",
                type: "info"
              })
            }
          />
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <LogOut size={20} color="#ef4444" />
          <Text style={styles.logoutText}>{t('logout')}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Theme Selection Modal */}
      <Modal visible={isThemeModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Tema de la App</Text>
              <TouchableOpacity onPress={() => setIsThemeModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              {[
                { id: "light", label: "Modo Claro", icon: Sun, color: "#f59e0b" },
                { id: "dark", label: "Modo Oscuro", icon: Moon, color: colors.primary },
                { id: "system", label: "Seguir Sistema", icon: Smartphone, color: "#8b949e" },
              ].map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.item,
                    { backgroundColor: colors.background, borderColor: mode === m.id ? m.color : colors.border }
                  ]}
                  onPress={() => {
                    setMode(m.id as any);
                    setIsThemeModalOpen(false);
                    showAlert({ title: "Tema Actualizado", message: `La app ahora está en ${m.label}`, type: "success" });
                  }}
                >
                  <View style={[styles.iconContainer, { backgroundColor: m.color + "15" }]}>
                    <m.icon size={20} color={m.color} />
                  </View>
                  <Text style={[styles.label, { color: colors.text, flex: 1 }]}>{m.label}</Text>
                  {mode === m.id && <CheckCircle size={20} color={m.color} />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>


      {/* Language Selection Modal */}
      <Modal visible={isLanguageModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{t('language')}</Text>
              <TouchableOpacity onPress={() => setIsLanguageModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 12, marginTop: 10 }}>
              {[
                { id: 'es', label: 'Español', flag: '🇪🇸' },
                { id: 'en', label: 'English', flag: '🇺🇸' }
              ].map((lang) => (
                <TouchableOpacity
                  key={lang.id}
                  style={[
                    styles.item,
                    { backgroundColor: colors.background, borderColor: language === lang.id ? '#ec4899' : colors.border }
                  ]}
                  onPress={() => {
                    setLanguage(lang.id as any);
                    setIsLanguageModalOpen(false);
                    showAlert({ title: t('success'), message: language === 'es' ? 'Language set to English' : 'Idioma cambiado a Español', type: "success" });
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    <Text style={{ fontSize: 20, marginRight: 12 }}>{lang.flag}</Text>
                    <Text style={[styles.label, { color: colors.text }]}>{lang.label}</Text>
                  </View>
                  {language === lang.id && <CheckCircle size={20} color="#ec4899" />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal visible={isModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Editar Perfil</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Nombre Completo</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                  placeholder="Tu nombre"
                  placeholderTextColor={colors.subtext}
                  value={editName}
                  onChangeText={setEditName}
                />
              </View>

              <TouchableOpacity
                style={[styles.submitButton, { backgroundColor: colors.primary }]}
                onPress={handleUpdateProfile}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={[styles.submitButtonText, { color: theme === "dark" ? "black" : "white" }]}>Guardar Cambios</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Customize Tabs Modal */}
      <Modal visible={isTabModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { minHeight: "80%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Personalizar Navegación</Text>
              <TouchableOpacity onPress={() => setIsTabModalOpen(false)}>
                <X size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1 }}>
              <Text style={{ color: colors.subtext, marginBottom: 20 }}>
                Configura cada uno de los 4 accesos rápidos inferiores.
              </Text>

              {tempConfig.map((slot, index) => (
                <View key={index} style={styles.slotCard}>
                  <Text style={styles.slotTitle}>BOTÓN {index + 1}</Text>
                  
                  {/* Screen Selector */}
                  <View style={styles.slotSection}>
                    <Text style={styles.slotLabel}>Pantalla:</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.choiceRow}>
                      {AVAILABLE_SCREENS.map(scr => (
                        <TouchableOpacity 
                          key={scr.id}
                          style={[styles.choiceBtn, slot.screenId === scr.id && styles.choiceBtnActive]}
                          onPress={() => updateSlot(index, "screenId", scr.id)}
                        >
                          <Text style={[styles.choiceText, slot.screenId === scr.id && styles.choiceTextActive]}>{scr.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>

                  {/* Icon Selector */}
                  <View style={styles.slotSection}>
                    <Text style={styles.slotLabel}>Icono:</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.choiceRow}>
                      {AVAILABLE_ICONS.map(ico => {
                        const Icon = ICON_MAP[ico];
                        return (
                          <TouchableOpacity 
                            key={ico}
                            style={[styles.iconChoiceBtn, slot.icon === ico && styles.iconChoiceBtnActive]}
                            onPress={() => updateSlot(index, "icon", ico)}
                          >
                            <Icon size={20} color={slot.icon === ico ? colors.primary : colors.subtext} />
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                </View>
              ))}

              <TouchableOpacity
                style={styles.submitButton}
                onPress={saveTabCustomization}
              >
                <Text style={styles.submitButtonText}>Guardar Mi Configuración</Text>
              </TouchableOpacity>
              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* Country Selection Modal */}
      <Modal visible={isCountryModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { minHeight: "70%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar País</Text>
              <TouchableOpacity onPress={() => setIsCountryModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1 }}>
              {COUNTRIES.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.item,
                    selectedCountry?.id === item.id && { borderColor: "#00e5ff", backgroundColor: colors.primary + "10" }
                  ]}
                  onPress={() => handleSelectCountry(item)}
                >
                  <Text style={{ fontSize: 24, marginRight: 15 }}>{item.flag}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, selectedCountry?.id === item.id && { color: colors.primary }]}>
                      {item.name}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                      <PremiumLabel text={`MONEDA: ${item.currency}`} color="#64748b" />
                      <PremiumLabel text={`CÓDIGO: ${item.code}`} color="#64748b" />
                    </View>
                  </View>
                  {selectedCountry?.id === item.id && (
                  <CheckCircle size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Security PIN Modal */}
      <Modal visible={isPinModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Configurar PIN</Text>
              <TouchableOpacity onPress={() => setIsPinModalOpen(false)}>
                <X size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={{ color: "#8b949e", marginBottom: 20 }}>
                Establece un código de 4 dígitos para proteger el acceso a tus datos financieros.
              </Text>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nuevo PIN de 4 dígitos</Text>
                <TextInput
                  style={[styles.input, { textAlign: "center", fontSize: 24, letterSpacing: 10 }]}
                  placeholder="0000"
                  placeholderTextColor="#30363d"
                  value={pin}
                  onChangeText={(val) => setPin(val.replace(/[^0-9]/g, "").slice(0, 4))}
                  keyboardType="numeric"
                  secureTextEntry
                />
              </View>

              <TouchableOpacity
                style={[styles.submitButton, { backgroundColor: pin.length === 4 ? "#00c288" : "#30363d" }]}
                onPress={handleSavePin}
                disabled={pin.length !== 4}
              >
                <Text style={styles.submitButtonText}>Activar Seguridad</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={isPassModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border, minHeight: '60%' }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#f9731615', justifyContent: 'center', alignItems: 'center' }}>
                  <Lock size={20} color="#f97316" />
                </View>
                <View>
                  <Text style={[styles.modalTitle, { color: colors.text }]}>Seguridad</Text>
                  <Text style={{ color: colors.subtext, fontSize: 12 }}>Cambiar contraseña de la app</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setIsPassModalOpen(false)}>
                <X size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Nueva Contraseña</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                  placeholder="Mínimo 6 caracteres"
                  placeholderTextColor={colors.subtext}
                  secureTextEntry
                  value={newPass}
                  onChangeText={setNewPass}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.subtext }]}>Confirmar Contraseña</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                  placeholder="Repite la contraseña"
                  placeholderTextColor={colors.subtext}
                  secureTextEntry
                  value={confirmPass}
                  onChangeText={setConfirmPass}
                />
              </View>

              <TouchableOpacity
                style={[styles.submitButton, { backgroundColor: colors.primary, marginTop: 10 }]}
                onPress={handleChangePassword}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={[styles.submitButtonText, { color: theme === "dark" ? "black" : "white" }]}>Actualizar Ahora</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Subscription Plans Modal */}
      <Modal visible={isSubscriptionModalOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { minHeight: "60%" }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Planes Premium</Text>
                <Text style={{ color: "#8b949e", fontSize: 13 }}>Elige el tiempo de tu licencia</Text>
              </View>
              <TouchableOpacity onPress={() => setIsSubscriptionModalOpen(false)}>
                <X size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {[
                { months: 1, label: "1 Mes", price: "S/ 29.99", color: "#00c288", icon: Circle },
                { months: 3, label: "3 Meses", price: "S/ 79.99", color: "#3b82f6", icon: Star },
                { months: 6, label: "6 Meses", price: "S/ 149.99", color: "#8b5cf6", icon: Shield },
              ].map((plan, idx) => {
                const PlanIcon = plan.icon;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: colors.background,
                      padding: 16,
                      borderRadius: 20,
                      marginBottom: 12,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                    onPress={() => {
                      const msg = `Hola, quiero adquirir el plan de ${plan.label} de PrestaHD Pro`;
                      const url = `whatsapp://send?phone=51902766324&text=${encodeURIComponent(msg)}`;
                      Linking.openURL(url).catch(() =>
                        showAlert({ title: "Error", message: "WhatsApp no está instalado", type: "error" })
                      );
                      setIsSubscriptionModalOpen(false);
                    }}
                  >
                    <View style={{
                      width: 45,
                      height: 45,
                      borderRadius: 14,
                      backgroundColor: plan.color + "15",
                      justifyContent: "center",
                      alignItems: "center",
                      marginRight: 16
                    }}>
                      <PlanIcon size={22} color={plan.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800" }}>{plan.label}</Text>
                      <Text style={{ color: plan.color, fontSize: 12, fontWeight: "600" }}>Licencia Premium</Text>
                      <Text style={{ color: colors.subtext, fontSize: 14, fontWeight: "700", marginTop: 2 }}>{plan.price}</Text>
                    </View>
                    <ChevronRight size={20} color={colors.subtext} />
                  </TouchableOpacity>
                );
              })}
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
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 15,
    paddingBottom: 16,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.8,
  },
  headerIcons: { flexDirection: "row", gap: 12 },
  scrollContent: { padding: 20, paddingBottom: 40 },
  profileSection: { alignItems: "center", marginBottom: 36, marginTop: 12 },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 28,
    backgroundColor: colors.primary + "20",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    borderColor: colors.primary + "60",
    marginBottom: 16,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  avatarText: { color: colors.primary, fontSize: 36, fontWeight: "900" },
  userName: { color: colors.text, fontSize: 24, fontWeight: "900", marginBottom: 4, letterSpacing: -0.8 },
  userEmail: { color: colors.subtext, fontSize: 13, fontWeight: "600" },
  solidPillRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  section: { marginBottom: 32 },
  sectionTitle: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    marginBottom: 14,
    marginLeft: 4,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    padding: 18,
    borderRadius: 22,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
    borderWidth: 1,
    borderColor: "transparent",
  },
  itemContent: { flex: 1 },
  label: { color: colors.text, fontSize: 15, fontWeight: "800" },
  value: { color: colors.subtext, fontSize: 12, marginTop: 3, fontWeight: "600" },

  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 20,
    marginTop: 10,
    marginBottom: 20,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#ef444440",
    backgroundColor: "#ef444408",
  },
  logoutText: { color: "#ef4444", fontSize: 16, fontWeight: "900", letterSpacing: 0.5 },
  
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    minHeight: "50%",
    padding: 24,
    borderTopWidth: 1.5,
    borderColor: colors.primaryGlow,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  modalTitle: { color: colors.text, fontSize: 24, fontWeight: "900", letterSpacing: -0.8 },
  modalBody: { flex: 1 },
  inputGroup: { marginBottom: 20 },
  inputLabel: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 8,
    marginLeft: 4,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: colors.cardElevated,
    borderRadius: 18,
    height: 58,
    paddingHorizontal: 18,
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  submitButton: {
    backgroundColor: colors.primary,
    height: 64,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  submitButtonText: { color: colors.onPrimary, fontSize: 18, fontWeight: "900", letterSpacing: 0.5 },
  slotCard: {
    backgroundColor: colors.cardElevated,
    borderRadius: 26,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  slotTitle: { color: colors.primary, fontSize: 11, fontWeight: "900", marginBottom: 16, letterSpacing: 1.5 },
  slotSection: { marginBottom: 16 },
  slotLabel: { color: colors.subtext, fontSize: 13, fontWeight: "800", marginBottom: 10 },
  choiceRow: { flexDirection: "row" },
  choiceBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.card,
    borderRadius: 14,
    marginRight: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  choiceBtnActive: {
    backgroundColor: colors.primaryDim,
    borderColor: colors.primary,
  },
  choiceText: { color: colors.subtext, fontSize: 13, fontWeight: "800" },
  choiceTextActive: { color: colors.primary },
  iconChoiceBtn: {
    width: 48,
    height: 48,
    backgroundColor: colors.card,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  iconChoiceBtnActive: {
    backgroundColor: colors.primaryDim,
    borderColor: colors.primary,
  },
});
