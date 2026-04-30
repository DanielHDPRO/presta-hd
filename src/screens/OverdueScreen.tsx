import React from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
} from "react-native";
import {
  Menu,
  Search,
  ShieldCheck,
  CheckCircle2,
  UserPlus,
} from "lucide-react-native";

export const OverdueScreen = () => {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity>
          <Menu size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Atrasados</Text>
        <View style={styles.headerIcons}>
          <TouchableOpacity style={styles.headerIcon}>
            <Search size={24} color="white" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIcon}>
            <ShieldCheck size={24} color="white" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Empty State */}
      <View style={styles.emptyContainer}>
        <View style={styles.checkCircle}>
          <CheckCircle2 size={80} color="#00c288" />
        </View>
        <Text style={styles.emptyTitle}>¡Sin Atrasos!</Text>
        <Text style={styles.emptySubtitle}>
          Excelente gestión, no hay cobros pendientes
        </Text>
      </View>

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fab}>
        <UserPlus size={28} color="#0b0e14" />
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0e14" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: "#161b22",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "white",
    letterSpacing: -0.5,
  },
  headerIcons: { flexDirection: "row", gap: 15 },
  headerIcon: { padding: 4 },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  checkCircle: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "#00c28815",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
  },
  emptyTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "white",
    marginBottom: 10,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#8b949e",
    textAlign: "center",
    lineHeight: 20,
  },
  fab: {
    position: "absolute",
    bottom: 110, // Adjusted for tab bar
    right: 20,
    backgroundColor: "#00c288",
    width: 65,
    height: 65,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#00c288",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
});
