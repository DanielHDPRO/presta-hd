import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Linking, Image } from "react-native";
import { ShieldAlert, MessageCircle, LogOut } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../contexts/AuthContext";

export const TrialExpiredScreen = () => {
  const { profile, logout } = useAuth();
  const adminPhone = "51993857248";

  const isBlocked = profile?.isBlocked;
  
  const handleContactAdmin = () => {
    const reason = isBlocked ? "mi cuenta ha sido suspendida" : "mi periodo de prueba ha terminado";
    const msg = `Hola, ${reason} y deseo soporte para PrestaHD Pro. ID: ${profile?.uid}`;
    const url = `whatsapp://send?phone=${adminPhone}&text=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() =>
      Linking.openURL(`https://wa.me/${adminPhone}?text=${encodeURIComponent(msg)}`)
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#000000", "#0b0e14", "#0b0e14"]}
        style={styles.gradient}
      >
        <View style={styles.content}>
          <View style={[styles.iconContainer, isBlocked && { backgroundColor: '#ef444415', borderColor: '#ef444430' }]}>
            <ShieldAlert size={80} color={isBlocked ? "#ef4444" : "#facc15"} />
          </View>
          
          <Text style={styles.title}>
            {isBlocked ? "Acceso Restringido" : "Periodo Finalizado"}
          </Text>
          
          <Text style={styles.description}>
            {isBlocked 
              ? "Tu cuenta ha sido suspendida por el sistema debido a una revisión administrativa o falta de pago."
              : "Tu acceso gratuito ha terminado. Para seguir gestionando tus préstamos y clientes, activa tu suscripción Pro."}
          </Text>

          <TouchableOpacity style={styles.proButton} onPress={handleContactAdmin}>
            <LinearGradient
              colors={isBlocked ? ["#ef4444", "#991b1b"] : ["#00e5ff", "#00c288"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.btnGradient}
            >
              <MessageCircle size={24} color="white" />
              <Text style={styles.proButtonText}>
                {isBlocked ? "CONTACTAR SOPORTE" : "ACTIVAR PLAN PRO"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutButton} onPress={logout}>
            <LogOut size={20} color="#8b949e" />
            <Text style={styles.logoutText}>Cerrar Sesión</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>SISTEMA DE BLOQUEO PRESTAHD PRO</Text>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0e14",
  },
  gradient: {
    flex: 1,
    padding: 30,
    justifyContent: "center",
  },
  content: {
    alignItems: "center",
    backgroundColor: "#161b2280",
    padding: 30,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: "#30363d",
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#FFD70015",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
    borderWidth: 2,
    borderColor: "#FFD70030",
  },
  title: {
    color: "white",
    fontSize: 28,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 15,
  },
  description: {
    color: "#8b949e",
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 40,
  },
  proButton: {
    width: "100%",
    height: 65,
    borderRadius: 20,
    overflow: "hidden",
    elevation: 8,
    shadowColor: "#00e5ff",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    marginBottom: 20,
  },
  btnGradient: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  proButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
  },
  logoutText: {
    color: "#8b949e",
    fontSize: 15,
    fontWeight: "700",
  },
  footer: {
    position: "absolute",
    bottom: 40,
    alignSelf: "center",
  },
  footerText: {
    color: "#30363d",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
  },
});
