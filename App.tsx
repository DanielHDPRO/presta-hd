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
import { AlertProvider } from "./src/contexts/AlertContext";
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
} from "lucide-react-native";
import { DarkTheme, DefaultTheme } from "@react-navigation/native";
import { Crown, DollarSign } from "lucide-react-native";
import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "./src/contexts/ThemeContext";
import * as Notifications from "expo-notifications";
import { LinearGradient } from "expo-linear-gradient";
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

// Importación de Pantallas
import { LoginScreen } from "./src/screens/LoginScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { PaymentsScreen } from "./src/screens/PaymentsScreen";
import { ClientsScreen } from "./src/screens/ClientsScreen";
import { CashflowScreen } from "./src/screens/CashflowScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { LoansScreen } from "./src/screens/LoansScreen";
import { ReceiptScreen } from "./src/screens/ReceiptScreen";
import { AdminUsersScreen } from "./src/screens/AdminUsersScreen";
import { SimulatorScreen } from "./src/screens/SimulatorScreen";
import { PaymentHistoryScreen } from "./src/screens/PaymentHistoryScreen";
import { CashCloseScreen } from "./src/screens/CashCloseScreen";
import { OverdueLoansScreen } from "./src/screens/OverdueLoansScreen";
import { LoanCalendarScreen } from "./src/screens/LoanCalendarScreen";
import { CardListScreen } from "./src/screens/CardListScreen";
import { NotificationsScreen } from "./src/screens/NotificationsScreen";
import { WelcomeScreen } from "./src/screens/WelcomeScreen";
import { PinLockScreen } from "./src/screens/PinLockScreen";
import { MembershipScreen } from "./src/screens/MembershipScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const Drawer = createDrawerNavigator();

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
  const { profile, logout } = useAuth();
  const { colors } = useTheme();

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
            logout();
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
  const [isVisible, setIsVisible] = useState(false);
  const actionStyles = React.useMemo(() => getActionStyles(colors), [colors]);

  return (
    <>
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
          onPress={() => setIsVisible(true)}
          activeOpacity={0.8}
        >
          <Plus size={32} color="white" />
        </TouchableOpacity>
      </View>

      <Modal
        visible={isVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsVisible(false)}
      >
        <TouchableOpacity 
          style={actionStyles.overlay} 
          activeOpacity={1} 
          onPress={() => setIsVisible(false)} 
        />
        <View style={actionStyles.sheet}>
          <View style={actionStyles.handle} />
          <View style={actionStyles.header}>
            <Text style={actionStyles.title}>Accesos Rápidos</Text>
            <TouchableOpacity onPress={() => setIsVisible(false)} style={actionStyles.closeBtn}>
              <X size={20} color={colors.subtext} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity 
            style={actionStyles.option}
            onPress={() => {
              setIsVisible(false);
              navigation.navigate("Loans", { openAdd: true });
            }}
          >
            <View style={[actionStyles.iconBox, { backgroundColor: "#00e5ff15" }]}>
              <PlusCircle size={24} color="#00e5ff" />
            </View>
            <View style={actionStyles.optionInfo}>
              <Text style={actionStyles.optionLabel}>Alta Avanzada (Maestra)</Text>
              <Text style={actionStyles.optionSub}>Nuevo Cliente + Préstamo + Migración</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity 
            style={actionStyles.cancelBtn}
            onPress={() => setIsVisible(false)}
          >
            <Text style={actionStyles.cancelText}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </>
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
  Payments: { component: PaymentsScreen, icon: CreditCard, label: "Recojo", color: "#00e5ff" },
  Clients: { component: ClientsScreen, icon: Users, label: "Clientes", color: "#00e5ff" },
  Cashflow: { component: CashflowScreen, icon: BarChart3, label: "Caja", color: "#00e5ff" },
  Simulator: { component: SimulatorScreen, icon: Calculator, label: "Simulador", color: "#00e5ff" },
  Overdue: { component: OverdueLoansScreen, icon: AlertCircle, label: "Retrasos", color: "#ef4444" },
  Cards: { component: CardListScreen, icon: ClipboardList, label: "Tarjetas", color: "#8b5cf6" },
  History: { component: PaymentHistoryScreen, icon: History, label: "Historial", color: "#00e5ff" },
  Settings: { component: SettingsScreen, icon: Settings, label: "Más", color: "#6b7280" },
};

const ICON_MAP: any = {
  LayoutDashboard, CreditCard, Users, BarChart3, Calculator, 
  AlertCircle, ClipboardList, History, Wallet, PlusCircle,
  Search, Bell, Settings, UserCog, Star, Home
};

// Navegación Inferior (Pestañas principales)
function MainTabs() {
  const { colors } = useTheme();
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
          paddingBottom: Platform.OS === "ios" ? 25 : 10,
          height: Platform.OS === "ios" ? 90 : 70,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.iconInactive,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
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
        component={LoansScreen}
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
        name="Pagos Retrasados"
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

function CoinParticle({ index }: { index: number }) {
  const translateY = useSharedValue(-50);
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0);
  const rotate = useSharedValue(0);

  useEffect(() => {
    const delay = Math.random() * 2000;
    const duration = 2000 + Math.random() * 2000;
    const startX = (Math.random() - 0.5) * 100;
    const endX = startX + (Math.random() - 0.5) * 200;

    opacity.value = withDelay(delay, withTiming(1, { duration: 500 }));
    scale.value = withDelay(delay, withSpring(1));
    translateY.value = withDelay(delay, withTiming(SCREEN_HEIGHT + 100, { duration }));
    translateX.value = withDelay(delay, withTiming(endX, { duration }));
    rotate.value = withDelay(delay, withTiming(360 * 2, { duration }));
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    opacity: opacity.value,
    transform: [
      { translateY: translateY.value },
      { translateX: translateX.value },
      { scale: scale.value },
      { rotate: `${rotate.value}deg` }
    ],
  }));

  return (
    <AnimatedReanimated.View style={[{ position: 'absolute' }, animatedStyle]}>
      <LinearGradient
        colors={["#FFD700", "#B8860B"]}
        style={{
          width: 14,
          height: 14,
          borderRadius: 7,
          shadowColor: "#FFD700",
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.8,
          shadowRadius: 10,
        }}
      />
    </AnimatedReanimated.View>
  );
}

function AnimatedSplashScreen({ onFinish }: { onFinish: () => void }) {
  const logoScale = useSharedValue(0.2);
  const logoOpacity = useSharedValue(0);
  const bgOpacity = useSharedValue(1);
  const auraScale = useSharedValue(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    setIsReady(true);
    
    // Sequence: Aura reveals first, then Logo
    auraScale.value = withSpring(1, { damping: 15 });
    
    logoOpacity.value = withDelay(400, withTiming(1, { duration: 1200 }));
    logoScale.value = withDelay(400, withSpring(1, { damping: 10, stiffness: 80 }));

    // Final exit transition
    const timer = setTimeout(() => {
      bgOpacity.value = withTiming(0, { duration: 1000 });
      logoOpacity.value = withTiming(0, { duration: 800 }, (finished) => {
        if (finished) runOnJS(onFinish)();
      });
    }, 4000);

    return () => clearTimeout(timer);
  }, []);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: bgOpacity.value,
    backgroundColor: '#05070a',
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity: withRepeat(withTiming(0.1, { duration: 2000 }), -1, true),
    transform: [{ scale: auraScale.value * 1.5 }],
  }));

  return (
    <AnimatedReanimated.View style={[styles.splashContainer, containerStyle]}>
      {/* Hyper-Modern Radial Gradient Effect */}
      <AnimatedReanimated.View 
        style={[
          {
            position: 'absolute',
            width: SCREEN_WIDTH * 1.5,
            height: SCREEN_WIDTH * 1.5,
            borderRadius: SCREEN_WIDTH * 0.75,
            backgroundColor: '#00e5ff',
          },
          auraStyle
        ]} 
      />
      
      {/* Ambient Grid / Mesh Pattern could go here if assets existed, 
          using subtle colored lines instead */}
      <View style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0.1 }}>
        <View style={{ position: 'absolute', top: '30%', width: '100%', height: 1, backgroundColor: '#00e5ff' }} />
        <View style={{ position: 'absolute', top: '60%', width: '100%', height: 1, backgroundColor: '#00e5ff' }} />
        <View style={{ position: 'absolute', left: '30%', height: '100%', width: 1, backgroundColor: '#00e5ff' }} />
        <View style={{ position: 'absolute', left: '60%', height: '100%', width: 1, backgroundColor: '#00e5ff' }} />
      </View>

      {/* Falling Coins Particles - Golden Orbs */}
      {isReady && [...Array(30)].map((_, i) => (
        <CoinParticle key={i} index={i} />
      ))}

      <AnimatedReanimated.View style={logoStyle}>
        <View style={{
          padding: 25,
          borderRadius: 40,
          backgroundColor: 'rgba(11, 14, 20, 0.8)',
          borderWidth: 1.5,
          borderColor: 'rgba(0, 229, 255, 0.2)',
          shadowColor: "#00e5ff",
          shadowOffset: { width: 0, height: 20 },
          shadowOpacity: 0.4,
          shadowRadius: 30,
          elevation: 20,
        }}>
          <Image 
            source={require("./assets/logo.png")} 
            style={{ width: 150, height: 150 }}
            resizeMode="contain"
          />
        </View>
      </AnimatedReanimated.View>

      <AnimatedReanimated.View 
        entering={FadeInDown.delay(1500)}
        style={styles.splashFooter}
      >
        <Text style={styles.splashFrom}>powered by</Text>
        <Text style={styles.splashBrand}>PRESTAHD <Text style={{ color: '#00e5ff' }}>ULTIMATE</Text></Text>
        <View style={{ width: 100, height: 2, backgroundColor: '#00e5ff', marginTop: 10, borderRadius: 1, opacity: 0.3 }} />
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
        console.log("Notification Response:", response);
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

  // Check Trial Expiration
  const isTrialExpired = profile?.createdAt && !profile?.isPro && 
    (Date.now() - new Date(profile.createdAt).getTime()) / (1000 * 3600 * 24) >= 7;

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
      ) : (isTrialExpired || isBlocked) ? (
        <Stack.Screen name="TrialExpired" component={TrialExpiredScreen} />
      ) : (
        <>
          {/* Menú Lateral y Tabs como base */}
          <Stack.Screen name="Main" component={DrawerNavigation} />

          {/* Pantallas secundarias en Stack */}
          <Stack.Screen name="Loans" component={LoansScreen} />
          <Stack.Screen name="Payments" component={PaymentsScreen} />
          <Stack.Screen name="LoanCalendar" component={LoanCalendarScreen} />
          <Stack.Screen name="Receipt" component={ReceiptScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="Membership" component={MembershipScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}


import * as SystemUI from "expo-system-ui";

function AppWrapper() {
  const { theme, colors } = useTheme();

  useEffect(() => {
    // Sincronizar el color de fondo del sistema con el tema de la app
    SystemUI.setBackgroundColorAsync(colors.background);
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
      <NavigationContainer theme={NavigationTheme}>
        <StatusBar style={theme === "dark" ? "light" : "dark"} />
        <AppNavigation />
      </NavigationContainer>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <AlertProvider>
            <AppWrapper />
          </AlertProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
