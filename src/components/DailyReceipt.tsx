import React from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
import { 
  Wallet, 
  Smartphone, 
  TrendingDown, 
  TrendingUp, 
  Briefcase, 
  CheckCircle2 
} from "lucide-react-native";

interface DailyReceiptProps {
  date: string;
  baseCash: number;
  totalCollected: number;
  totalCash: number;
  totalYape: number;
  totalInterbank: number;
  totalLent: number;
  expenses: number;
  netBalance: number; // Final general
  cashOnHand: number; // Physical cash
  colors: any;
}

export const DailyReceipt = ({
  date,
  baseCash,
  totalCollected,
  totalCash,
  totalYape,
  totalInterbank,
  totalLent,
  expenses,
  netBalance,
  cashOnHand,
  colors,
}: DailyReceiptProps) => {
  const formatCurrency = (val: number) => {
    const num = Number(val) || 0;
    const formatted = num.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, "$&,");
    return `S/ ${formatted}`;
  };

  return (
    <View style={styles.container}>
      {/* Receipt Header */}
      <View style={styles.ticketHeader}>
        <Text style={styles.brandTitle}>PRESTAHD PRO</Text>
        <Text style={styles.brandSub}>GESTIÓN FINANCIERA DIGITAL</Text>
        <View style={styles.receiptBadge}>
          <Text style={styles.receiptBadgeText}>RESUMEN DE CIERRE DIARIO</Text>
        </View>
        <Text style={styles.timestamp}>{date}</Text>
      </View>

      <View style={styles.dottedDivider} />

      {/* Primary KPI Section */}
      <View style={styles.section}>
        <View style={styles.mainKpiRow}>
          <View style={styles.mainKpi}>
            <Text style={styles.kpiLabel}>SALDO TOTAL GENERAL</Text>
            <Text style={[styles.kpiValue, { color: netBalance >= 0 ? "#00c288" : "#ef4444" }]}>
              {formatCurrency(netBalance)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Breakdown Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>DETALLE DE MOVIMIENTOS</Text>
        
        <View style={styles.itemRow}>
          <View style={styles.itemLabelGroup}>
            <Wallet size={16} color="#666" />
            <Text style={styles.itemLabel}>Base Inicial (Efectivo)</Text>
          </View>
          <Text style={styles.itemValue}>{formatCurrency(baseCash)}</Text>
        </View>

        <View style={styles.itemRow}>
          <View style={styles.itemLabelGroup}>
            <TrendingUp size={16} color="#00c288" />
            <Text style={styles.itemLabel}>Total Recaudado (Cobros)</Text>
          </View>
          <Text style={[styles.itemValue, { color: "#00c288" }]}>+ {formatCurrency(totalCollected)}</Text>
        </View>

        <View style={styles.subItemRow}>
          <Text style={styles.subItemLabel}>• En Efectivo</Text>
          <Text style={styles.subItemValue}>{formatCurrency(totalCash)}</Text>
        </View>
        <View style={styles.subItemRow}>
          <Text style={styles.subItemLabel}>• Por Yape</Text>
          <Text style={styles.subItemValue}>{formatCurrency(totalYape)}</Text>
        </View>
        <View style={styles.subItemRow}>
          <Text style={styles.subItemLabel}>• Por Transferencia</Text>
          <Text style={styles.subItemValue}>{formatCurrency(totalInterbank)}</Text>
        </View>

        <View style={[styles.itemRow, { marginTop: 15 }]}>
          <View style={styles.itemLabelGroup}>
            <TrendingDown size={16} color="#ef4444" />
            <Text style={styles.itemLabel}>Nuevos Préstamos (Salidas)</Text>
          </View>
          <Text style={[styles.itemValue, { color: "#ef4444" }]}>- {formatCurrency(totalLent)}</Text>
        </View>

        <View style={styles.itemRow}>
          <View style={styles.itemLabelGroup}>
            <Briefcase size={16} color="#f59e0b" />
            <Text style={styles.itemLabel}>Gastos Operativos</Text>
          </View>
          <Text style={[styles.itemValue, { color: "#f59e0b" }]}>- {formatCurrency(expenses)}</Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Physical Cash Section */}
      <View style={[styles.section, styles.highlightSection]}>
        <View style={styles.cashBox}>
          <Text style={styles.cashLabel}>EFECTIVO FÍSICO EN MANO</Text>
          <Text style={styles.cashValue}>{formatCurrency(cashOnHand)}</Text>
          <Text style={styles.cashNote}>Monto que debe estar en el bolsillo/caja</Text>
        </View>
      </View>

      <View style={styles.dottedDivider} />

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.verifiedRow}>
          <CheckCircle2 size={18} color="#00c288" />
          <Text style={styles.verifiedText}>CIERRE VERIFICADO POR PRESTAHD PRO</Text>
        </View>
        <Text style={styles.footerNote}>
          Este es un comprobante digital oficial de la jornada.
          Generado el {new Date().toLocaleDateString()} a las {new Date().toLocaleTimeString()}.
        </Text>
        <View style={styles.barcodePlaceholder}>
          <View style={[styles.barcodeBar, { width: '80%' }]} />
          <View style={[styles.barcodeBar, { width: '60%', height: 2, marginTop: 4 }]} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 800, // Standard receipt width for high res sharing
    backgroundColor: "#ffffff",
    padding: 60,
    borderRadius: 0, // Flat for image capture
  },
  ticketHeader: {
    alignItems: "center",
    marginBottom: 40,
  },
  brandTitle: {
    fontSize: 48,
    fontWeight: "900",
    color: "#000000",
    letterSpacing: 2,
  },
  brandSub: {
    fontSize: 16,
    color: "#666",
    fontWeight: "800",
    letterSpacing: 4,
    marginBottom: 20,
  },
  receiptBadge: {
    backgroundColor: "#000",
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 4,
    marginBottom: 15,
  },
  receiptBadgeText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1,
  },
  timestamp: {
    fontSize: 18,
    color: "#333",
    fontWeight: "600",
  },
  dottedDivider: {
    height: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderStyle: "dashed",
    marginVertical: 30,
  },
  divider: {
    height: 2,
    backgroundColor: "#eee",
    marginVertical: 40,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#999",
    letterSpacing: 1.5,
    marginBottom: 25,
  },
  mainKpiRow: {
    alignItems: "center",
  },
  mainKpi: {
    alignItems: "center",
  },
  kpiLabel: {
    fontSize: 16,
    color: "#888",
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 10,
  },
  kpiValue: {
    fontSize: 72,
    fontWeight: "900",
    letterSpacing: -2,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  itemLabelGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  itemLabel: {
    fontSize: 22,
    color: "#333",
    fontWeight: "700",
  },
  itemValue: {
    fontSize: 24,
    fontWeight: "900",
    color: "#000",
  },
  subItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingLeft: 28,
    marginBottom: 8,
    opacity: 0.7,
  },
  subItemLabel: {
    fontSize: 18,
    color: "#555",
    fontWeight: "600",
  },
  subItemValue: {
    fontSize: 18,
    color: "#000",
    fontWeight: "700",
  },
  highlightSection: {
    backgroundColor: "#f8f9fa",
    padding: 40,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#eee",
  },
  cashBox: {
    alignItems: "center",
  },
  cashLabel: {
    fontSize: 14,
    color: "#666",
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 8,
  },
  cashValue: {
    fontSize: 52,
    fontWeight: "900",
    color: "#000",
    marginBottom: 4,
  },
  cashNote: {
    fontSize: 14,
    color: "#999",
    fontWeight: "600",
    fontStyle: "italic",
  },
  footer: {
    alignItems: "center",
    marginTop: 20,
  },
  verifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 15,
  },
  verifiedText: {
    fontSize: 16,
    fontWeight: "900",
    color: "#00c288",
  },
  footerNote: {
    fontSize: 14,
    color: "#aaa",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 40,
    marginBottom: 40,
  },
  barcodePlaceholder: {
    alignItems: "center",
    opacity: 0.1,
  },
  barcodeBar: {
    height: 12,
    backgroundColor: "#000",
    borderRadius: 1,
  },
});
