import "react-native-gesture-handler";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import React, { useState, useEffect, useRef } from "react";
import { View, Text, TouchableOpacity, Alert, Modal, StyleSheet, Dimensions, Platform, ActivityIndicator, Animated, Image } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer, useNavigation } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItemList,
} from "@react-navigation/drawer";
import { AuthProvider, useAuth } from "./src/contexts/AuthContext";
import { TrialExpiredScreen } from "./src/screens/TrialExpiredScreen";
import { AlertProvider, useAlert } from "./src/contexts/AlertContext";
import {
  LayoutDashboard,
  CreditCard,
  Users,
  BarChart3,
  Settings,
  UserCog,
  History,
  Wallet,
  Plus,
  AlertTriangle,
  UserPlus,
  PlusCircle,
  X,
  Calendar,
  LogOut,
  Calculator,
  BookOpen,
  AlertCircle,
  ClipboardList,
  Search,
  Star,
  Home,
  Bell,
  Database,
  Zap,
} from "lucide-react-native";
import { DarkTheme, DefaultTheme } from "@react-navigation/native";
import { Crown, DollarSign } from "lucide-react-native";
import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "./src/contexts/ThemeContext";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import * as BackgroundFetch from "expo-background-fetch";
import { checkOverdueAndNotify, setupNotificationChannels, requestNotificationPermissions } from "./src/services/NotificationService";

import { LinearGradient } from "expo-linear-gradient";
import { LanguageProvider } from "./src/contexts/LanguageContext";
import { 
  default as AnimatedReanimated,
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSpring, 
  withRepeat, 
  withSequence,
  withDelay,
  runOnJS,
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
  ZoomOut
} from "react-native-reanimated";
import { normalize } from "./src/utils/responsive";

import { LoginScreen } from "./src/screens/LoginScreen";
import { WelcomeScreen } from "./src/screens/WelcomeScreen";
import { NotificationsScreen } from "./src/screens/NotificationsScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { ClientsScreen } from "./src/screens/ClientsScreen";
import { CashflowScreen } from "./src/screens/CashflowScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
// LoansScreen removed - functionality moved to AddLoanModal
import { ReceiptScreen } from "./src/screens/ReceiptScreen";
import { AdminUsersScreen } from "./src/screens/AdminUsersScreen";
import { SimulatorScreen } from "./src/screens/SimulatorScreen";
import { PaymentHistoryScreen } from "./src/screens/PaymentHistoryScreen";
import { CashCloseScreen } from "./src/screens/CashCloseScreen";
import { OverdueLoansScreen } from "./src/screens/OverdueLoansScreen";
import { DatabaseScreen } from "./src/screens/DatabaseScreen";
import { LoanCalendarScreen } from "./src/screens/LoanCalendarScreen";
import { CardListScreen } from "./src/screens/CardListScreen";
import { PinLockScreen } from "./src/screens/PinLockScreen";
import { MembershipScreen } from "./src/screens/MembershipScreen";
import { AddLoanModal } from "./src/components/AddLoanModal";
import { ClientFlyAnimation } from "./src/components/ClientFlyAnimation";

const BACKGROUND_NOTIFICATION_TASK = "BACKGROUND_NOTIFICATION_TASK";

TaskManager.defineTask(BACKGROUND_NOTIFICATION_TASK, async () => {
  try {
    const overdueCount = await checkOverdueAndNotify();
    return overdueCount > 0 
      ? BackgroundFetch.BackgroundFetchResult.NewData 
      : BackgroundFetch.BackgroundFetchResult.NoData;
  } catch (error) {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

const PremiumTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: "#00e5ff", // Neon Cyan
    background: "#05070a", // Deep Space Black
    card: "#0b0e14",
    text: "#ffffff",
    border: "#161b22",
    notification: "#00e5ff",
  },
};

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const Drawer = createDrawerNavigator();
export const navigationRef = React.createRef<any>();

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#05070a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashFooter: {
    position: 'absolute',
    bottom: 50,
    alignItems: 'center',
  },
  splashFrom: {
    color: '#8b949e',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  splashBrand: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

// Contenido personalizado del Menú Lateral
function CustomDrawerContent(props: any) {
  const { logout, profile } = useAuth();
  const { colors } = useTheme();
  const { showAlert } = useAlert();

  return (
    <DrawerContentScrollView {...props} style={{ backgroundColor: colors.drawer }} contentContainerStyle={{ paddingTop: 0 }}>
      {/* Perfil Premium Header */}
      <LinearGradient
        colors={[colors.primary, colors.primary + "dd"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: 60,
          paddingBottom: 25,
          paddingHorizontal: 20,
          borderBottomLeftRadius: 35,
          borderBottomRightRadius: 35,
          marginBottom: 15,
          elevation: 10,
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.3,
          shadowRadius: 15,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View
            style={{
              width: 65,
              height: 65,
              borderRadius: 22,
              backgroundColor: "rgba(255,255,255,0.2)",
              justifyContent: "center",
              alignItems: "center",
              borderWidth: 2,
              borderColor: "rgba(255,255,255,0.4)",
              overflow: "hidden"
            }}
          >
            {profile?.photoURL ? (
              <Image 
                source={{ uri: profile.photoURL }} 
                style={{ width: "100%", height: "100%" }} 
              />
            ) : (
              <Text style={{ color: "#fff", fontSize: 26, fontWeight: "900" }}>
                {profile?.name?.[0]?.toUpperCase() || "U"}
              </Text>
            )}
          </View>
          
          <View style={{ marginLeft: 15, flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "900", letterSpacing: -0.5 }} numberOfLines={1}>
                {profile?.name || "Usuario"}
              </Text>
              {profile?.isPro && <Crown size={14} color="#FFD700" fill="#FFD700" />}
            </View>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 12, fontWeight: "600", marginTop: 2 }} numberOfLines={1}>
              {profile?.email}
            </Text>
            
            {/* Badge de Rol */}
            <View style={{ 
              alignSelf: "flex-start", 
              marginTop: 8, 
              backgroundColor: "rgba(0,0,0,0.2)", 
              paddingHorizontal: 8, 
              paddingVertical: 3, 
              borderRadius: 8 
            }}>
              <Text style={{ color: "#fff", fontSize: 9, fontWeight: "900", letterSpacing: 0.5 }}>
                {profile?.role?.toUpperCase() || "CLIENTE"}
              </Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      <View style={{ paddingHorizontal: 10 }}>
        <DrawerItemList {...props} />
      </View>

      <View style={{ marginTop: 20, paddingHorizontal: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.separator }}>
        <TouchableOpacity
          style={{
            flexDirection: "row",
            alignItems: "center",
            padding: 16,
            borderRadius: 18,
            backgroundColor: colors.danger + "10",
          }}
          onPress={() => {
            props.navigation.closeDrawer();
            showAlert({
              title: "Cerrar Sesión",
              message: "¿Estás seguro de que deseas salir de PrestaHD? Deberás ingresar tus credenciales nuevamente la próxima vez.",
              type: "warning",
              onConfirm: () => logout()
            });
          }}
        >
          <LogOut color={colors.danger} size={20} style={{ marginRight: 14 }} />
          <Text style={{ color: colors.danger, fontSize: 15, fontWeight: "800" }}>
            Cerrar Sesión
          </Text>
        </TouchableOpacity>
        
        <Text style={{ color: colors.subtext, fontSize: 10, textAlign: "center", marginTop: 25, fontWeight: "700", opacity: 0.5 }}>
          PRESTAHD PRO v1.2.0
        </Text>
      </View>
    </DrawerContentScrollView>
  );
}

const CustomTabBarButton = () => {
  const { theme, colors } = useTheme();
  const navigation = useNavigation<any>();

  return (
    <View style={{ position: "relative", alignItems: "center", flex: 1 }} pointerEvents="box-none">
      {/* The Hole / Cutout effect */}
      <View style={{
        position: "absolute",
        top: -30,
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: colors.background,
      }} />
      {/* The actual FAB */}
      <TouchableOpacity
        style={{
          top: -24,
          justifyContent: "center",
          alignItems: "center",
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: "#8b5cf6",
          elevation: 8,
          shadowColor: "#8b5cf6",
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.5,
          shadowRadius: 10,
        }}
        onPress={() => DeviceEventEmitter.emit("openAddLoan")}
        activeOpacity={0.8}
      >
        <Plus size={32} color="white" />
      </TouchableOpacity>
    </View>
  );
};

const getActionStyles = (colors: any) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    backgroundColor: colors.card,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: Platform.OS === "ios" ? 40 : 24,
    borderWidth: 1,
    borderColor: colors.border,
  },
  handle: {
    width: 40,
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
    alignSelf: "center",
    marginBottom: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  closeBtn: {
    padding: 5,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: colors.background,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  optionInfo: {
    flex: 1,
  },
  optionLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  optionSub: {
    color: colors.subtext,
    fontSize: 12,
    marginTop: 2,
  },
  cancelBtn: {
    marginTop: 10,
    height: 55,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },
});

// Diccionario de todas las pantallas disponibles para las pestañas
const AVAILABLE_TABS: Record<string, any> = {
  Dashboard: { component: DashboardScreen, icon: LayoutDashboard, label: "Inicio", color: "#00e5ff" },
  Clients: { component: ClientsScreen, icon: Users, label: "Clientes", color: "#00e5ff" },
  Cashflow: { component: CashflowScreen, icon: BarChart3, label: "Caja", color: "#00e5ff" },
  Overdue: { component: OverdueLoansScreen, icon: AlertCircle, label: "Pagos Hoy", color: "#00e5ff" },
  Cards: { component: CardListScreen, icon: ClipboardList, label: "Tarjetas", color: "#8b5cf6" },
  History: { component: PaymentHistoryScreen, icon: History, label: "Historial", color: "#00e5ff" },
  Settings: { component: SettingsScreen, icon: Settings, label: "Más", color: "#6b7280" },
  Database: { component: DatabaseScreen, icon: Database, label: "Base de Datos", color: "#00c288" },
};

const ICON_MAP: any = {
  LayoutDashboard, CreditCard, Users, BarChart3, Calculator, 
  AlertCircle, ClipboardList, History, Wallet, PlusCircle,
  Search, Bell, Settings, UserCog, Star, Home, Database
};

// Navegación Inferior (Pestañas principales)
function MainTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [tabConfig, setTabConfig] = useState<any[]>([
    { screenId: "Dashboard", icon: "LayoutDashboard" },
    { screenId: "Clients", icon: "Users" },
    { screenId: "Overdue", icon: "AlertCircle" },
    { screenId: "Cards", icon: "ClipboardList" },
  ]);

  React.useEffect(() => {
    const loadTabs = async () => {
      try {
        const saved = await AsyncStorage.getItem("userTabConfig");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.length === 4) {
            setTabConfig(parsed);
          }
        }
      } catch (e) {}
    };
    loadTabs();
    const subscription = DeviceEventEmitter.addListener("updateTabs", loadTabs);
    return () => subscription.remove();
  }, []);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopWidth: 1,
          borderTopColor: colors.separator,
          paddingBottom: Platform.OS === "ios" ? insets.bottom + 10 : 15,
          height: Platform.OS === "ios" ? 85 + insets.bottom : 80,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.iconInactive,
        tabBarLabelStyle: {
          fontSize: normalize(9),
          fontWeight: "800",
          marginBottom: 5,
        },
      }}
      sceneContainerStyle={{ backgroundColor: colors.background }}
    >
      {tabConfig.slice(0, 2).map((config, index) => {
        const tabInfo = AVAILABLE_TABS[config.screenId];
        const IconComponent = ICON_MAP[config.icon] || tabInfo.icon;
        return (
          <Tab.Screen
            key={config.screenId + index}
            name={config.screenId}
            component={tabInfo.component}
            options={{
              tabBarIcon: ({ color, size }) => <IconComponent color={color} size={size} />,
              tabBarLabel: tabInfo.label,
            }}
          />
        );
      })}

      <Tab.Screen
        name="AddAction"
        component={DashboardScreen}
        options={{
          tabBarLabel: "",
          tabBarIcon: () => null,
          tabBarButton: (props) => <CustomTabBarButton {...props} />,
        }}
      />

      {tabConfig.slice(2, 4).map((config, index) => {
        const tabInfo = AVAILABLE_TABS[config.screenId];
        const IconComponent = ICON_MAP[config.icon] || tabInfo.icon;
        return (
          <Tab.Screen
            key={config.screenId + index}
            name={config.screenId}
            component={tabInfo.component}
            options={{
              tabBarIcon: ({ color, size }) => <IconComponent color={color} size={size} />,
              tabBarLabel: tabInfo.label,
            }}
          />
        );
      })}
    </Tab.Navigator>
  );
}

// Menú Lateral (Drawer) que contiene las Tabs
function DrawerNavigation() {
  const { profile } = useAuth();
  const { colors } = useTheme();
  const isAdmin = profile?.role === "admin" && !profile?.ownerId;

  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: {
          backgroundColor: colors.drawer,
          width: 280,
        },
        drawerActiveTintColor: colors.primary,
        drawerInactiveTintColor: colors.subtext,
        drawerActiveBackgroundColor: colors.primary + "15",
        drawerLabelStyle: {
          fontSize: 14,
          fontWeight: "700",
          marginLeft: -8,
        },
      }}
    >
      <Drawer.Screen
        name="Inicio"
        component={MainTabs}
        options={{
          drawerIcon: ({ color }) => (
            <LayoutDashboard color={color} size={22} />
          ),
        }}
      />
      <Drawer.Screen
        name="Cierre de Caja"
        component={CashCloseScreen}
        options={{
          drawerIcon: ({ color }) => <Wallet color={color} size={22} />,
        }}
      />
      <Drawer.Screen
        name="Pagos de Hoy"
        component={OverdueLoansScreen}
        options={{
          drawerIcon: ({ color }) => <AlertCircle color={color} size={22} />,
        }}
      />
      <Drawer.Screen
        name="Historial de Pagos"
        component={PaymentHistoryScreen}
        options={{
          drawerIcon: ({ color }) => <History color={color} size={22} />,
        }}
      />
      <Drawer.Screen
        name="Simulador"
        component={SimulatorScreen}
        options={{
          drawerIcon: ({ color }) => <Calculator color={color} size={22} />,
        }}
      />
      <Drawer.Screen
        name="Control de Tarjetas"
        component={CardListScreen}
        options={{
          drawerIcon: ({ color }) => <ClipboardList color={color} size={22} />,
        }}
      />
      {isAdmin && (
        <Drawer.Screen
          name="Consola God Mode"
          component={AdminUsersScreen}
          options={{
            drawerIcon: ({ color }) => <UserCog color={color} size={22} />,
            drawerLabelStyle: { color: colors.primary, fontWeight: "900" }
          }}
        />
      )}
      <Drawer.Screen
        name="Configuración"
        component={SettingsScreen}
        options={{
          drawerIcon: ({ color }) => <Settings color={color} size={22} />,
        }}
      />
    </Drawer.Navigator>
  );
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

function AnimatedSplashScreen({ onFinish }: { onFinish: () => void }) {
  const logoScale = useSharedValue(0.2);
  const logoOpacity = useSharedValue(0);
  const bgOpacity = useSharedValue(1);
  const auraScale = useSharedValue(0);
  const auraOpacity = useSharedValue(0);
  const [isReady, setIsReady] = useState(false);
  const footerY = useSharedValue(50);
  const footerOpacity = useSharedValue(0);

  useEffect(() => {
    setIsReady(true);
    
    // Phase 1: Aura & Grid Reveal
    auraOpacity.value = withTiming(0.6, { duration: 1000 });
    auraScale.value = withSpring(1.2, { damping: 10 });

    // Phase 2: Logo Entry (Spring Physics)
    logoOpacity.value = withDelay(400, withTiming(1, { duration: 800 }));
    logoScale.value = withDelay(400, withSpring(1, { damping: 8, stiffness: 60 }));

    // Phase 3: Footer Slide In
    footerOpacity.value = withDelay(1000, withTiming(1, { duration: 1000 }));
    footerY.value = withDelay(1000, withSpring(0, { damping: 12 }));

    // Final exit transition
    const timer = setTimeout(() => {
      bgOpacity.value = withTiming(0, { duration: 1000 });
      logoOpacity.value = withTiming(0, { duration: 800 }, (finished) => {
        if (finished) runOnJS(onFinish)();
      });
    }, 3500);

    return () => clearTimeout(timer);
  }, []);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: bgOpacity.value,
    backgroundColor: '#05070a',
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [
      { scale: logoScale.value },
      { perspective: 1000 },
      { rotateX: withRepeat(withTiming('10deg', { duration: 2000 }), -1, true) }
    ],
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.value * withRepeat(withTiming(0.4, { duration: 2000 }), -1, true),
    transform: [{ scale: auraScale.value * (1 + withRepeat(withTiming(0.1, { duration: 3000 }), -1, true)) }],
  }));

  const footerStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
    transform: [{ translateY: footerY.value }],
  }));

  return (
    <AnimatedReanimated.View style={[styles.splashContainer, containerStyle]}>
      {/* Background Ambience: Deep Space Fog */}
      <View style={{ position: 'absolute', width: '100%', height: '100%', backgroundColor: '#05070a' }} />
      
      {/* Cinematic Aura Glow */}
      <AnimatedReanimated.View 
        style={[
          {
            position: 'absolute',
            width: SCREEN_WIDTH * 1.2,
            height: SCREEN_WIDTH * 1.2,
            borderRadius: SCREEN_WIDTH * 0.6,
            backgroundColor: '#00e5ff',
            opacity: 0.15,
          },
          auraStyle
        ]} 
      />
      
      {/* High-Tech Grid Background (Subtle) */}
      <View style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0.08 }}>
        {[...Array(15)].map((_, i) => (
          <View key={`v-${i}`} style={{ position: 'absolute', left: `${(i + 1) * 6.6}%`, height: '100%', width: 0.5, backgroundColor: '#00e5ff' }} />
        ))}
        {[...Array(30)].map((_, i) => (
          <View key={`h-${i}`} style={{ position: 'absolute', top: `${(i + 1) * 3.3}%`, width: '100%', height: 0.5, backgroundColor: '#00e5ff' }} />
        ))}
      </View>

      <AnimatedReanimated.View style={logoStyle}>
        <View style={{
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Image 
            source={require("./assets/logo.png")} 
            style={{ width: 180, height: 180 }}
            resizeMode="contain"
          />
        </View>
      </AnimatedReanimated.View>

      <AnimatedReanimated.View style={[styles.splashFooter, footerStyle]}>
        <Text style={[styles.splashFrom, { letterSpacing: 3, opacity: 0.7 }]}>POWERED BY</Text>
        <Text style={[styles.splashBrand, { fontSize: 18 }]}>PRESTAHD <Text style={{ color: '#00e5ff' }}>ULTIMATE</Text></Text>
        <View style={{ width: 120, height: 2, backgroundColor: '#00e5ff', marginTop: 12, borderRadius: 1, opacity: 0.4 }} />
      </AnimatedReanimated.View>
    </AnimatedReanimated.View>
  );
}

// Lógica de Navegación Condicional (Auth)
function AppNavigation() {
  const { user, profile, isAuthReady } = useAuth();
  const [isPinLocked, setIsPinLocked] = useState(false);
  const [savedPin, setSavedPin] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const notificationListener = React.useRef<any>();
  const responseListener = React.useRef<any>();

  React.useEffect(() => {
    const checkPin = async () => {
      const pin = await AsyncStorage.getItem("userAppPin");
      if (pin && pin.length === 4) {
        setSavedPin(pin);
        setIsPinLocked(true);
      }
    };
    checkPin();
  }, []);

  React.useEffect(() => {
    if (user?.uid) {
      // Listen for notifications while the app is foregrounded
      notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
        console.log("Notification Received:", notification);
      });

      // Listen for when user taps on notification
      responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
        const data = response.notification.request.content.data;
        if (data?.screen) {
          setTimeout(() => {
            navigationRef.current?.navigate(data.screen, data.params);
          }, 500);
        }
      });

      return () => {
        Notifications.removeNotificationSubscription(notificationListener.current);
        Notifications.removeNotificationSubscription(responseListener.current);
      };
    }
  }, [user]);

  if (showSplash) {
    return <AnimatedSplashScreen onFinish={() => setShowSplash(false)} />;
  }

  if (!isAuthReady) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0b0e14", justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#00e5ff" />
      </View>
    );
  }

  // Check Trial/Subscription Expiration
  let isExpired = false;
  if (profile && profile.role !== "admin") {
    const expiryDateStr = profile.subscriptionExpiresAt || profile.subscriptionExpiry;
    if (expiryDateStr) {
      const diffTime = new Date(expiryDateStr).getTime() - new Date().getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) {
        isExpired = true;
      }
    } else if (profile.createdAt && !profile.isPro) {
      // Fallback: 7 days after createdAt ONLY if they are not Pro
      const diffDays = (Date.now() - new Date(profile.createdAt).getTime()) / (1000 * 3600 * 24);
      if (diffDays >= 7) {
        isExpired = true;
      }
    }
  }

  const isBlocked = profile?.isBlocked;

  if (isPinLocked && savedPin) {
    return <PinLockScreen correctPin={savedPin} onSuccess={() => setIsPinLocked(false)} />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        animationDuration: 400,
        gestureEnabled: true,
        gestureDirection: "horizontal",
      }}
    >
      {!user ? (
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
        </>
      ) : (isExpired || isBlocked) ? (
        <Stack.Screen name="TrialExpired" component={TrialExpiredScreen} />
      ) : (
        <>
          <Stack.Screen name="Main" component={DrawerNavigation} />
          <Stack.Screen name="LoanCalendar" component={LoanCalendarScreen} />
          <Stack.Screen name="Receipt" component={ReceiptScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="Membership" component={MembershipScreen} />
          <Stack.Screen name="Database" component={DatabaseScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

function GlobalUI() {
  const navigation = useNavigation<any>();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialClient, setInitialClient] = useState<any>(null);
  const { colors } = useTheme();

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("openAddLoan", (data?: any) => {
      setInitialClient(data?.client || null);
      setIsModalOpen(true);
    });
    return () => sub.remove();
  }, []);

  return (
    <>
      <AddLoanModal 
        visible={isModalOpen} 
        onClose={() => {
          setIsModalOpen(false);
          setInitialClient(null);
        }} 
        initialClient={initialClient}
        onSuccess={(newLoan) => {
          setIsModalOpen(false);
          setInitialClient(null);
          // Navigate directly to Receipt with full data
          navigation.navigate("Receipt", { loan: newLoan, type: "disbursement" });
        }} 
      />
    </>
  );
}


import * as SystemUI from "expo-system-ui";

function GlobalTrialBanner() {
  const { profile } = useAuth();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const expiryDateStr = profile?.subscriptionExpiresAt || profile?.subscriptionExpiry;
  if (!expiryDateStr) return null;
  
  const now = new Date();
  const expiry = new Date(expiryDateStr);
  const diffTime = expiry.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  const isExpired = diffDays <= 0;
  const isPro = profile?.isPro;
  const isAdmin = profile?.role === "admin";

  if (isPro || isAdmin || isExpired) return null;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => navigation.navigate("Membership")}
    >
      <LinearGradient
        colors={['#ff6b00', '#ff006a']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: Platform.OS === 'ios' ? insets.top : insets.top + 5,
          paddingBottom: 10,
          paddingHorizontal: 16,
        }}
      >
        <PremiumLabel 
          text={`PRUEBA PREMIUM: ${diffDays} ${diffDays === 1 ? 'DÍA RESTANTE' : 'DÍAS RESTANTES'}`}
          color="#ffffff"
          icon={Zap}
          iconSize={14}
        />
      </LinearGradient>
    </TouchableOpacity>
  );
}

function AppWrapper() {
  const { theme, colors } = useTheme();

  useEffect(() => {
    // Register background task for notifications
    const registerTask = async () => {
      try {
        await setupNotificationChannels();
        await requestNotificationPermissions();
        await BackgroundFetch.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK, {
          minimumInterval: 60 * 15, // 15 minutes
          stopOnTerminate: false, // android only
          startOnBoot: true, // android only
        });
      } catch (err) {
        console.log("Task Register failed:", err);
      }
    };
    registerTask();
  }, [colors.background]);

  const NavigationTheme = {
    ...(theme === "dark" ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme === "dark" ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.primary,
    },
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <NavigationContainer theme={NavigationTheme} ref={navigationRef}>
        <StatusBar style={theme === "dark" ? "light" : "dark"} />
        <View style={{ flex: 1 }}>
          <GlobalTrialBanner />
          <AppNavigation />
          <GlobalUI />
        </View>
      </NavigationContainer>
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AlertProvider>
            <LanguageProvider>
              <AuthProvider>
                <AppWrapper />
              </AuthProvider>
            </LanguageProvider>
          </AlertProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
