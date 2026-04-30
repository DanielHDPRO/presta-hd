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
  CheckCircle2,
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
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";

const ICON_MAP: any = {
  LayoutDashboard, CreditCard, Users, BarChart3, Calculator, 
  AlertCircle, ClipboardList, History, Wallet, PlusCircle,
  Search, Bell, Settings, UserCog, Star, Home
};
import { useAuth } from "../contexts/AuthContext";
import { useAlert } from "../contexts/AlertContext";
import { db } from "../firebase";
import { doc, setDoc } from "@react-native-firebase/firestore";
import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";
import { useTheme } from "../contexts/ThemeContext";
import { Moon, Sun, Smartphone } from "lucide-react-native";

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
  
  const AVAILABLE_SCREENS = [
    { id: "Dashboard", label: "Inicio", defaultIcon: "LayoutDashboard" },
    { id: "Payments", label: "Recojo", defaultIcon: "CreditCard" },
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
      message: "¿Estás seguro de que deseas desactivar la seguridad por PIN?",
      type: "info",
      onConfirm: async () => {
        await AsyncStorage.removeItem("userAppPin");
        setHasPin(false);
        showAlert({
          title: "Seguridad Desactivada",
          message: "Se ha eliminado el PIN de acceso.",
          type: "success"
        });
      }
    });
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.header }]}>
        <TouchableOpacity onPress={() => navigation.openDrawer()}>
          <Menu size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Más</Text>
        <View style={styles.headerIcons}>
          <TouchableOpacity
            onPress={() => {}}
          >
            <Bell size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>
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
            const badgeColor = isExpired ? "#ef4444" : (isPro ? "#00c288" : "#f59e0b");
            const badgeText = isExpired ? "PLAN EXPIRADO" : (isPro ? "PLAN PRO ACTIVADO" : "MODO PRUEBA");
            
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
                 badgeText: "7 DÍAS GRATIS",
                 title: "Prueba Premium gratis",
                 sub: "Sin pago ahora",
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
                       <View style={{ 
                         flexDirection: 'row', 
                         alignItems: 'center', 
                         backgroundColor: 'rgba(255,255,255,0.25)', 
                         alignSelf: 'flex-start', 
                         paddingHorizontal: 8, 
                         paddingVertical: 4, 
                         borderRadius: 8, 
                         marginBottom: 4 
                       }}>
                         <Gift size={12} color="#ffffff" style={{ marginRight: 4 }} />
                         <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 }}>{bannerConfig.badgeText}</Text>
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
              <View style={[styles.proBadge, { backgroundColor: badgeColor + "20", borderColor: badgeColor + "40" }]}>
                <Text style={[styles.proText, { color: badgeColor }]}>
                  {badgeText} {remainingTime && !isExpired ? `| ${remainingTime.toUpperCase()}` : ""}
                </Text>
              </View>
            );
          })()}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.subtext }]}>Licencia</Text>
          <SettingItem
            icon={Crown}
            label="Membresía y Soporte"
            value="Ver planes Pro o contactar ayuda"
            color="#facc15"
            onPress={handlePremiumPress}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.subtext }]}>Cuenta</Text>
          <SettingItem
            icon={User}
            label="Perfil"
            value="Editar datos"
            onPress={() => {
              setEditName(profile?.name || "");
              setIsModalOpen(true);
            }}
          />
          <SettingItem
            icon={Moon}
            label="Tema de la App"
            value={mode === "light" ? "Modo Claro" : mode === "dark" ? "Modo Oscuro" : "Sistema"}
            color={colors.primary}
            onPress={() => setIsThemeModalOpen(true)}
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
            label="Seguridad"
            value={hasPin ? "PIN Activado" : "Configurar PIN"}
            color={hasPin ? colors.primary : colors.subtext}
            onPress={() => (hasPin ? handleRemovePin() : setIsPinModalOpen(true))}
          />
          <SettingItem
            icon={Bell}
            label="Notificaciones"
            value="Activas"
            onPress={() => {
              showAlert({
                title: "Notificaciones",
                message: "Las notificaciones inteligentes están activadas por defecto para el plan Pro.",
                type: "info"
              });
            }}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.subtext }]}>Sistema</Text>
          <SettingItem
            icon={LayoutTemplate}
            label="Personalizar Menú"
            value="Elige las 4 pestañas inferiores"
            color="#8b5cf6"
            onPress={() => setIsTabModalOpen(true)}
          />
          <SettingItem
            icon={Database}
            label="Base de Datos"
            value="Sincronización forzada"
            color={colors.accent}
            onPress={forceResync}
          />
          <SettingItem
            icon={Info}
            label="Acerca de"
            value="Versión 1.0.0 (Nativa)"
            onPress={() =>
              showAlert({
                title: "PrestaHD Pro",
                message: "Versión 1.0.0 Nativa\nDiseñado para una gestión financiera impecable.\n\nSoporte: flyershdpro@gmail.com",
                type: "info"
              })
            }
          />
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <LogOut size={20} color="#ef4444" />
          <Text style={styles.logoutText}>Cerrar Sesión</Text>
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
                  {mode === m.id && <CheckCircle2 size={20} color={m.color} />}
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
                    <Text style={styles.value}>
                      Moneda: {item.currency} | Código: {item.code}
                    </Text>
                  </View>
                  {selectedCountry?.id === item.id && (
                    <CheckCircle2 size={20} color={colors.primary} />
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
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 10 : 15,
    paddingBottom: 15,
    backgroundColor: colors.card,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.5,
  },
  headerIcons: { flexDirection: "row", gap: 15 },
  scrollContent: { padding: 20 },
  profileSection: { alignItems: "center", marginBottom: 40, marginTop: 20 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary + "20",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary + "40",
    marginBottom: 15,
  },
  avatarText: { color: colors.primary, fontSize: 32, fontWeight: "900" },
  userName: { color: colors.text, fontSize: 22, fontWeight: "800" },
  userEmail: { color: colors.subtext, fontSize: 14, marginTop: 4 },
  proBadge: {
    backgroundColor: colors.primary + "20",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.primary + "40",
  },
  proText: { color: colors.primary, fontSize: 10, fontWeight: "900" },

  section: { marginBottom: 30 },
  sectionTitle: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    marginBottom: 15,
    marginLeft: 5,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    padding: 15,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
  },
  itemContent: { flex: 1 },
  label: { color: colors.text, fontSize: 15, fontWeight: "700" },
  value: { color: colors.subtext, fontSize: 12, marginTop: 2 },

  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 20,
    marginTop: 10,
  },
  logoutText: { color: "#ef4444", fontSize: 16, fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    minHeight: "50%",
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
  modalBody: { flex: 1 },
  inputGroup: { marginBottom: 20 },
  inputLabel: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 8,
    marginLeft: 4,
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 16,
    height: 55,
    paddingHorizontal: 15,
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
  },
  submitButtonText: { color: colors.background, fontSize: 18, fontWeight: "900" },
  slotCard: {
    backgroundColor: colors.background,
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  slotTitle: { color: colors.primary, fontSize: 10, fontWeight: "900", marginBottom: 15, letterSpacing: 1 },
  slotSection: { marginBottom: 15 },
  slotLabel: { color: colors.subtext, fontSize: 13, fontWeight: "700", marginBottom: 10 },
  choiceRow: { flexDirection: "row" },
  choiceBtn: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: colors.card,
    borderRadius: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  choiceBtnActive: {
    backgroundColor: colors.primary + "20",
    borderColor: colors.primary,
  },
  choiceText: { color: colors.subtext, fontSize: 13, fontWeight: "700" },
  choiceTextActive: { color: colors.primary },
  iconChoiceBtn: {
    width: 45,
    height: 45,
    backgroundColor: colors.card,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconChoiceBtnActive: {
    backgroundColor: colors.primary + "20",
    borderColor: colors.primary,
  },
});
