import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Platform,
} from "react-native";
import {
  Bell,
  ChevronLeft,
  DollarSign,
  AlertCircle,
  UserPlus,
  TrendingUp,
  Clock,
} from "lucide-react-native";
import { db, auth } from "../firebase";
import { useTheme } from "../contexts/ThemeContext";
import { PremiumLabel } from "../components/PremiumLabel";
import Animated, { FadeInRight } from "react-native-reanimated";

export const NotificationsScreen = ({ navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    const unsubscribe = db.collection("notifications")
      .where("userId", "==", uid)
      .limit(100)
      .onSnapshot((snap) => {
      const data = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as any[];
      
      const sorted = data.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });

      setNotifications(sorted);
      setLoading(false);
    }, (error) => {
      console.error("Error loading notifications:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const getIcon = (type: string) => {
    switch (type) {
      case "payment":
        return <DollarSign size={20} color={colors.primary} />;
      case "overdue":
        return <AlertCircle size={20} color={colors.danger} />;
      case "new_client":
        return <UserPlus size={20} color="#8b5cf6" />;
      case "milestone":
        return <TrendingUp size={20} color="#facc15" />;
      default:
        return <Bell size={20} color={colors.subtext} />;
    }
  };

  const getIconColor = (type: string) => {
    switch (type) {
      case "payment": return colors.primary;
      case "overdue": return colors.danger;
      case "new_client": return "#8b5cf6";
      case "milestone": return "#facc15";
      default: return colors.subtext;
    }
  };

  const getTimeAgo = (timestamp: any) => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return "Ahora mismo";
    if (minutes < 60) return `Hace ${minutes} min`;
    if (hours < 24) return `Hace ${hours} h`;
    return `Hace ${days} d`;
  };

  const renderItem = ({ item, index }: { item: any; index: number }) => (
    <Animated.View 
      entering={FadeInRight.delay(index * 100)}
      style={[styles.notificationCard, !item.read && styles.unreadCard]}
    >
      <TouchableOpacity style={styles.cardContent}>
        <View style={[styles.iconContainer, { backgroundColor: `${getIconColor(item.type)}15` }]}>
          {getIcon(item.type)}
        </View>
        <View style={styles.textContainer}>
          <View style={styles.cardHeader}>
            <Text style={styles.title}>{item.title}</Text>
            {!item.read && <View style={styles.unreadDot} />}
          </View>
          <Text style={styles.message} numberOfLines={2}>{item.message}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <PremiumLabel 
              text={getTimeAgo(item.createdAt)} 
              icon={Clock} 
              color="#64748b" 
            />
            <PremiumLabel 
              text={item.type?.toUpperCase()} 
              color={getIconColor(item.type)} 
            />
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === 'dark' ? "light-content" : "dark-content"} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notificaciones</Text>
        <View style={styles.headerBadge}>
          <Text style={styles.badgeText}>{notifications.filter(n => !n.read).length}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Bell size={64} color={colors.border} />
              <Text style={styles.emptyTitle}>Todo al día</Text>
              <Text style={styles.emptySub}>No tienes notificaciones pendientes.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 20,
    paddingBottom: 20,
    gap: 14,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  backBtn: {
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
    flex: 1,
    letterSpacing: -0.8,
  },
  headerBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  badgeText: {
    color: colors.onPrimary,
    fontWeight: "900",
    fontSize: 13,
    letterSpacing: 0.5,
  },
  listContainer: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  notificationCard: {
    backgroundColor: colors.card,
    borderRadius: 28,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  unreadCard: {
    borderColor: colors.primary + "50",
    backgroundColor: colors.primary + "08",
  },
  cardContent: {
    flexDirection: "row",
    padding: 18,
    gap: 16,
    alignItems: "flex-start",
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  textContainer: { flex: 1 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.3,
    flex: 1,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginLeft: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
    elevation: 4,
  },
  message: {
    fontSize: 13,
    color: colors.subtext,
    lineHeight: 19,
    marginBottom: 12,
    fontWeight: "500",
  },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyState: {
    alignItems: "center",
    marginTop: 100,
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: colors.text,
    marginTop: 10,
    letterSpacing: -0.8,
  },
  emptySub: {
    fontSize: 15,
    color: colors.subtext,
    textAlign: "center",
    fontWeight: "600",
    lineHeight: 22,
  },
});
