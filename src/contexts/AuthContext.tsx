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
import { doc, setDoc, onSnapshot, updateDoc, getDoc } from "@react-native-firebase/firestore";
import { 
  setupNotificationChannels, 
  checkOverdueAndNotify, 
  requestNotificationPermissions 
} from "../services/NotificationService";
import { getDeviceId } from "../services/DeviceService";
import { Alert } from "react-native";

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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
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
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        const unsubProfile = onSnapshot(
          doc(db, "users", currentUser.uid),
          (docSnap) => {
            if (docSnap.exists()) {
              const profileData = docSnap.data() as UserProfile;
              
              // SINGLE DEVICE SESSION CHECK
              if (!isLoggingIn.current && localDeviceId.current && profileData.deviceId && profileData.deviceId !== localDeviceId.current) {
                Alert.alert(
                  "Sesión cerrada",
                  "Tu cuenta ha sido abierta en otro dispositivo. Se cerrará la sesión en este dispositivo por seguridad.",
                  [{ text: "OK", onPress: () => logout() }]
                );
                return;
              }

              setProfile(profileData);

              // Check overdue loans 3 seconds after profile loads
              const targetUid = profileData.ownerId || currentUser.uid;
              setTimeout(() => checkOverdueAndNotify(targetUid), 3000);
            }
            setIsAuthReady(true);
          },
          (error) => {
            console.error("Error fetching profile:", error);
            setIsAuthReady(true);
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
      await updateDoc(doc(db, "users", res.user.uid), { 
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
          const userRef = doc(db, "users", res.user.uid);
          const docSnap = await getDoc(userRef);
          const now = new Date();
          const photoURL = res.user.photoURL || "";
          if (!docSnap.exists()) {
            const trialExpiry = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
            await setDoc(userRef, {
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
            await updateDoc(userRef, { 
              lastLogin: now.toISOString(),
              photoURL: photoURL || docSnap.data()?.photoURL || "",
              deviceId: await getDeviceId(),
            });
          }
        } catch (e) {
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
      await setDoc(doc(db, "users", res.user.uid), newProfile);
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
