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
  CheckCircle2,
  Clock,
} from "lucide-react-native";
import { db, auth } from "../firebase";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  limit,
  doc,
  updateDoc,
} from "@react-native-firebase/firestore";
import Animated, { FadeInRight, FadeInUp } from "react-native-reanimated";

export const NotificationsScreen = ({ navigation }: any) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", uid),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as any[];
      
      // Sort in memory to avoid Firestore index requirements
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

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, "notifications", id), { read: true });
    } catch (e) {
      console.error(e);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "payment":
        return <DollarSign size={20} color="#00e5ff" />;
      case "overdue":
        return <AlertCircle size={20} color="#ef4444" />;
      case "new_client":
        return <UserPlus size={20} color="#8b5cf6" />;
      case "milestone":
        return <TrendingUp size={20} color="#facc15" />;
      default:
        return <Bell size={20} color="#8b949e" />;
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
      <TouchableOpacity 
        style={styles.cardContent}
        onPress={() => markAsRead(item.id)}
      >
        <View style={[styles.iconContainer, { backgroundColor: `${getIconColor(item.type)}20` }]}>
          {getIcon(item.type)}
        </View>
        <View style={styles.textContainer}>
          <View style={styles.cardHeader}>
            <Text style={styles.title}>{item.title}</Text>
            {!item.read && <View style={styles.unreadDot} />}
          </View>
          <Text style={styles.message} numberOfLines={2}>{item.message}</Text>
          <View style={styles.footer}>
            <Clock size={10} color="#6b7280" />
            <Text style={styles.timeAgo}>{getTimeAgo(item.createdAt)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );

  const getIconColor = (type: string) => {
    switch (type) {
      case "payment": return "#00e5ff";
      case "overdue": return "#ef4444";
      case "new_client": return "#8b5cf6";
      case "milestone": return "#facc15";
      default: return "#8b949e";
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notificaciones</Text>
        <View style={styles.headerBadge}>
          <Text style={styles.badgeText}>{notifications.filter(n => !n.read).length}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#00e5ff" />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Bell size={64} color="#161b22" />
              <Text style={styles.emptyTitle}>Todo al día</Text>
              <Text style={styles.emptySub}>No tienes notificaciones pendientes.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#05070a" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 15 : 20,
    paddingBottom: 20,
    gap: 15,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#161b22",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "white",
    flex: 1,
  },
  headerBadge: {
    backgroundColor: "#00e5ff",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeText: {
    color: "#05070a",
    fontWeight: "900",
    fontSize: 12,
  },
  listContainer: { paddingHorizontal: 20, paddingBottom: 40 },
  notificationCard: {
    backgroundColor: "#0b0e14",
    borderRadius: 24,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#161b22",
    overflow: "hidden",
  },
  unreadCard: {
    borderColor: "#00e5ff30",
    backgroundColor: "#00e5ff05",
  },
  cardContent: {
    flexDirection: "row",
    padding: 18,
    gap: 15,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  textContainer: { flex: 1 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: "white",
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#00e5ff",
  },
  message: {
    fontSize: 13,
    color: "#8b949e",
    lineHeight: 18,
    marginBottom: 8,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  timeAgo: {
    fontSize: 10,
    color: "#6b7280",
    fontWeight: "600",
  },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyState: {
    alignItems: "center",
    marginTop: 100,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "white",
    marginTop: 10,
  },
  emptySub: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
  },
});
