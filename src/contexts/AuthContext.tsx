import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "../firebase";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithCredential,
  FirebaseAuthTypes,
} from "@react-native-firebase/auth";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { 
  setupNotificationChannels, 
  checkOverdueAndNotify, 
  requestNotificationPermissions 
} from "../services/NotificationService";
import { getDeviceId } from "../services/DeviceService";
import { useAlert } from "./AlertContext";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: "admin" | "user" | "collector";
  ownerId?: string;
  isBlocked?: boolean;
  isPro?: boolean;
  subscriptionExpiry?: string;
  subscriptionExpiresAt?: any;
  trialStartedAt?: string;
  createdAt: string;
  lastLogin?: string;
  deviceId?: string;
  photoURL?: string;
}

interface AuthContextType {
  user: FirebaseAuthTypes.User | null;
  profile: UserProfile | null;
  isAuthReady: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  registerWithEmail: (
    email: string,
    pass: string,
    name: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateUserPassword: (newPass: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isLocalLoaded, setIsLocalLoaded] = useState(false);
  const { showAlert } = useAlert();
  const isLoggingIn = React.useRef(false);
  const localDeviceId = React.useRef<string | null>(null);

  useEffect(() => {
    const initDevice = async () => {
      const id = await getDeviceId();
      localDeviceId.current = id;
    };
    initDevice();
  }, []);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId:
        "622850760251-3v46og6g2j5cee33qfs702t2p2ulrec8.apps.googleusercontent.com",
    });
  }, []);

  useEffect(() => {
    // Setup notification channels on app start
    setupNotificationChannels();
    requestNotificationPermissions();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        // FAST LOCAL LOAD
        try {
          const cachedProfile = await AsyncStorage.getItem(`profile_${currentUser.uid}`);
          if (cachedProfile) {
            setProfile(JSON.parse(cachedProfile));
            setIsAuthReady(true);
          }
        } catch (e) {
          console.log("Error loading cached profile", e);
        }

        const unsubProfile = db
          .collection("users")
          .doc(currentUser.uid)
          .onSnapshot(
            (docSnap) => {
              if (docSnap.exists) {
                const profileData = docSnap.data() as UserProfile;
                
                if (!profileData) {
                  console.log("Profile data is null even if doc exists");
                  return;
                }

                if (!isLoggingIn.current && localDeviceId.current && profileData.deviceId && profileData.deviceId !== localDeviceId.current) {
                  showAlert({
                    title: "Sesión cerrada",
                    message: "Tu cuenta ha sido abierta en otro dispositivo.",
                    type: "warning",
                    onConfirm: () => logout(),
                  });
                  return;
                }

                setProfile(profileData);
                AsyncStorage.setItem(`profile_${currentUser.uid}`, JSON.stringify(profileData));
                AsyncStorage.setItem('last_logged_in_uid', currentUser.uid);

                // AUTO-SYNC REGISTRATION DATE IF MISSING (Defensive)
                if (!profileData.createdAt && currentUser.metadata.creationTime) {
                  db.collection("users").doc(currentUser.uid).update({
                    createdAt: new Date(currentUser.metadata.creationTime).toISOString()
                  }).catch(e => console.log("Auto-sync createdAt failed", e));
                }
              } else {
                // If user exists in Auth but NOT in Firestore, fix it!
                console.log("User doc missing, creating emergency profile...");
                const now = new Date();
                db.collection("users").doc(currentUser.uid).set({
                  uid: currentUser.uid,
                  email: currentUser.email || "",
                  name: currentUser.displayName || "Usuario",
                  role: "user",
                  isPro: false,
                  createdAt: now.toISOString(),
                  lastLogin: now.toISOString(),
                  subscriptionExpiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
                }).catch(e => console.log("Emergency profile creation failed", e));
              }
              setIsAuthReady(true);
            },
            (error) => {
              console.log("Sync Restricted - Using Local Profile");
              setIsAuthReady(true); // Let them in anyway
            }
          );
        return () => unsubProfile();
      } else {
        setProfile(null);
        setIsAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    isLoggingIn.current = true;
    try {
      const res = await signInWithEmailAndPassword(auth, email, pass);
      const devId = await getDeviceId();
      await db.collection("users").doc(res.user.uid).update({ 
        lastLogin: new Date().toISOString(),
        deviceId: devId 
      });
    } catch (e) {
      console.log("Error updating lastLogin/deviceId", e);
      throw e;
    } finally {
      // Delay disabling isLoggingIn to let snapshots settle
      setTimeout(() => {
        isLoggingIn.current = false;
      }, 3000);
    }
  };

  const loginWithGoogle = async () => {
    isLoggingIn.current = true;
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();

      if (response.type === "success") {
        const { idToken } = response.data;
        if (!idToken) throw new Error("No ID Token found");

        const googleCredential = GoogleAuthProvider.credential(idToken);
        const res = await signInWithCredential(auth, googleCredential);
        try {
          const userRef = db.collection("users").doc(res.user.uid);
          const docSnap = await userRef.get();
          const now = new Date();
          const photoURL = res.user.photoURL || "";
          if (!docSnap.exists) {
            const trialExpiry = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
            await userRef.set({
              uid: res.user.uid,
              email: res.user.email || "",
              name: res.user.displayName || "",
              photoURL: photoURL,
              role: "user",
              isPro: false,
              trialStartedAt: now.toISOString(),
              subscriptionExpiresAt: trialExpiry.toISOString(),
              createdAt: now.toISOString(),
              lastLogin: now.toISOString(),
              deviceId: await getDeviceId(),
            });
          } else {
            await userRef.update({ 
              lastLogin: now.toISOString(),
              photoURL: photoURL || docSnap.data()?.photoURL || "",
              deviceId: await getDeviceId(),
            });
          }
        }
 catch (e) {
          console.log("Error handling Google user doc", e);
        }
      } else {
        console.log("Sign in was cancelled or failed");
      }
    } catch (error: any) {
      console.error("Google Sign In Error:", error);
      throw error;
    } finally {
      setTimeout(() => {
        isLoggingIn.current = false;
      }, 3000);
    }
  };

  const registerWithEmail = async (
    email: string,
    pass: string,
    name: string,
  ) => {
    isLoggingIn.current = true;
    try {
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      const now = new Date();
      const trialExpiry = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days
      const newProfile: UserProfile = {
        uid: res.user.uid,
        email,
        name,
        role: "user",
        isPro: false,
        trialStartedAt: now.toISOString(),
        subscriptionExpiresAt: trialExpiry.toISOString(),
        createdAt: now.toISOString(),
        lastLogin: now.toISOString(),
        deviceId: await getDeviceId(),
      };
      await db.collection("users").doc(res.user.uid).set(newProfile);
    } finally {
      setTimeout(() => {
        isLoggingIn.current = false;
      }, 3000);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const updateUserPassword = async (newPass: string) => {
    if (!auth.currentUser) throw new Error("No hay usuario autenticado");
    await auth.currentUser.updatePassword(newPass);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAuthReady,
        loginWithEmail,
        loginWithGoogle,
        registerWithEmail,
        logout,
        resetPassword,
        updateUserPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
