import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { db } from "../firebase";
import {
  doc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  updateDoc,
} from "@react-native-firebase/firestore";

// ── Notification behavior ──────────────────────────────────────────────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// ── Android channel setup ──────────────────────────────────────────────────────
export const setupNotificationChannels = async () => {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync("prestahd_alerts", {
      name: "Alertas PrestaHD",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 100, 300],
      lightColor: "#00e5ff",
      sound: "default",
    });
    await Notifications.setNotificationChannelAsync("prestahd_reminders", {
      name: "Recordatorios",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250],
      lightColor: "#00c288",
      sound: "default",
    });
  } catch (e) {
    // Silent fail — non-critical
  }
};

// ── Request permissions ────────────────────────────────────────────────────────
export const requestNotificationPermissions = async (): Promise<boolean> => {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === "granted") return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
};

// ── Local notification (fire immediately) ─────────────────────────────────────
export const scheduleLocalNotification = async (
  title: string,
  body: string,
  seconds: number = 1
) => {
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: { seconds: Math.max(1, seconds) },
    });
  } catch (error) {
    // Silent fail — notifications are non-critical
  }
};

// ── Save to Firestore + local notification ─────────────────────────────────────
export const addNotification = async (
  userId: string,
  title: string,
  message: string,
  type: string
) => {
  if (!userId) return;
  try {
    const notificationId = `${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const data = {
      id: notificationId,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "notifications", notificationId), data);
    await scheduleLocalNotification(title, message, 1);
  } catch (error) {
    // Silent fail
  }
};

// ── Mark notification as read ─────────────────────────────────────────────────
export const markNotificationRead = async (notificationId: string) => {
  try {
    await updateDoc(doc(db, "notifications", notificationId), { read: true });
  } catch {
    // Silent fail
  }
};

// ── Check overdue loans and notify (Anti-Spam) ──────────────────────────────────
export const checkOverdueAndNotify = async (targetUid: string) => {
  if (!targetUid) return 0;
  try {
    const q = query(
      collection(db, "loans"),
      where("ownerId", "==", targetUid),
      where("status", "==", "active")
    );
    const snapshot = await getDocs(q);
    const today = new Date().toISOString().split("T")[0];
    const now = Date.now();
    let overdueCount = 0;

    // Check last notification time to avoid spamming (every 6 hours)
    const lastCheck = await AsyncStorage.getItem(`lastOverdueNotify_${targetUid}`);
    if (lastCheck && now - parseInt(lastCheck) < 6 * 3600 * 1000) {
      console.log("Skipping overdue notifications, recently notified.");
      return 0;
    }

    for (const docSnap of snapshot.docs) {
      const loan = docSnap.data();
      const hasOverdue = loan.schedule?.some(
        (s: any) =>
          s.status === "overdue" ||
          (s.status === "pending" && s.date < today)
      );

      if (hasOverdue) {
        overdueCount++;
        // Notify about specific client (only the first few to avoid flood)
        if (overdueCount <= 3) {
          await scheduleLocalNotification(
            `🚨 Atraso: ${loan.clientName}`,
            `Tiene cuotas vencidas por cobrar. ¡Revise su estado!`,
            overdueCount * 2
          );
        }
      }
    }

    if (overdueCount > 0) {
      await AsyncStorage.setItem(`lastOverdueNotify_${targetUid}`, now.toString());
    }
    
    return overdueCount;
  } catch (error) {
    console.log("Error in checkOverdueAndNotify:", error);
    return 0;
  }
};

// ── Check today's expected payments ──────────────────────────────────────────
export const checkTodayPaymentsAndNotify = async (targetUid: string) => {
  if (!targetUid) return 0;
  try {
    const today = new Date().toISOString().split("T")[0];
    const q = query(
      collection(db, "loans"),
      where("ownerId", "==", targetUid),
      where("status", "==", "active")
    );
    const snapshot = await getDocs(q);
    let todayCount = 0;
    let totalExpected = 0;

    snapshot.forEach((docSnap) => {
      const loan = docSnap.data();
      const inst = loan.schedule?.find(
        (s: any) => s.date === today && s.status === "pending"
      );
      if (inst) {
        todayCount++;
        totalExpected += inst.amount || 0;
      }
    });

    if (todayCount > 0) {
      await scheduleLocalNotification(
        "📅 Cobros del Día",
        `${todayCount} cuota${todayCount > 1 ? "s" : ""} por cobrar hoy — S/ ${totalExpected.toFixed(2)}`,
        2
      );
    }
    return todayCount;
  } catch {
    return 0;
  }
};
