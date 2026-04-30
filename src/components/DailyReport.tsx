import React from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
import { Wallet, Users, AlertCircle, Calendar } from "lucide-react-native";

interface DailyReportProps {
  date: string;
  portfolioBalance: number;
  totalCollected: number;
  totalLent: number;
  expenses: number;
  finalCash: number;
  payments: any[];
  overdueClients: any[];
  colors: any;
}

export const DailyReport = ({
  date,
  portfolioBalance,
  totalCollected,
  totalLent,
  expenses,
  finalCash,
  payments,
  overdueClients,
  colors,
}: DailyReportProps) => {
  const formatCurrency = (val: number) => {
    if (isNaN(val)) return "S/ 0.00";
    const formatted = Number(val).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, "$&,");
    return `S/ ${formatted}`;
  };

  return (
    <View style={[styles.container, { backgroundColor: "#ffffff" }]}>
      {/* Executive Header */}
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <View style={styles.headerTop}>
          <Text style={styles.brandName}>PRESTAHD PRO • SISTEMA DE GESTIÓN</Text>
          <View style={styles.reportTagBox}>
            <Text style={styles.reportTag}>ESTADO DE CUENTA DIARIO</Text>
          </View>
        </View>
        <Text style={styles.headerTitle}>REPORTE MAESTRO DE OPERACIONES</Text>
        <View style={styles.headerInfoRow}>
          <Calendar size={14} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.headerDate}>{date}</Text>
          <View style={styles.headerDot} />
          <Text style={styles.headerStatus}>Cierre de Jornada Verificado</Text>
        </View>
      </View>

      <View style={styles.content}>
        {/* KPI Dashboard */}
        <View style={styles.kpiContainer}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>SALDO TOTAL EN CARTERA</Text>
            <Text style={[styles.kpiValue, { color: colors.primary }]}>{formatCurrency(portfolioBalance)}</Text>
            <Text style={styles.kpiSub}>Capital Activo en Mercado</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>RENDIMIENTO DEL DÍA</Text>
            <Text style={[styles.kpiValue, { color: colors.success }]}>{formatCurrency(totalCollected)}</Text>
            <Text style={styles.kpiSub}>Total Recaudado Hoy</Text>
          </View>
        </View>

        {/* Financial Flow Section */}
        <View style={styles.sectionHeader}>
          <Wallet size={18} color={colors.primary} />
          <Text style={styles.sectionTitleText}>FLUJO DE CAJA (INGRESO NETO)</Text>
        </View>

        <View style={styles.flowCard}>
          <View style={styles.flowRow}>
            <Text style={styles.flowLabel}>(+) Ingresos (Cobranza)</Text>
            <Text style={[styles.flowValue, { color: colors.success }]}>+ {formatCurrency(totalCollected)}</Text>
          </View>
          <View style={styles.flowRow}>
            <Text style={styles.flowLabel}>(-) Egresos (Nuevos Préstamos)</Text>
            <Text style={[styles.flowValue, { color: colors.danger }]}>- {formatCurrency(totalLent)}</Text>
          </View>
          <View style={styles.flowRow}>
            <Text style={styles.flowLabel}>(-) Gastos de Operación</Text>
            <Text style={[styles.flowValue, { color: colors.warning }]}>- {formatCurrency(expenses)}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.flowRowTotal}>
            <Text style={styles.flowLabelTotal}>EFECTIVO NETO EN MANO</Text>
            <Text style={styles.flowValueTotal}>{formatCurrency(finalCash)}</Text>
          </View>
        </View>

        {/* Detailed Client Performance */}
        <View style={styles.tablesContainer}>
          {/* Left Table: Payments Detail */}
          <View style={styles.tableColumn}>
            <View style={styles.sectionHeader}>
              <Users size={16} color={colors.primary} />
              <Text style={styles.sectionTitleText}>DETALLE DE COBROS REALIZADOS</Text>
            </View>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeaderText, { flex: 2 }]}>CLIENTE</Text>
                <Text style={[styles.tableHeaderText, { flex: 1.5 }]}>ÚLT. PAGO</Text>
                <Text style={[styles.tableHeaderText, { flex: 1, textAlign: "right" }]}>MONTO</Text>
              </View>
              {payments.length > 0 ? (
                payments.slice(0, 15).map((p, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={[styles.tableCell, { flex: 2 }]} numberOfLines={1}>{p.clientName}</Text>
                    <Text style={[styles.tableCell, { flex: 1.5, fontSize: 10, color: '#666' }]}>{p.date || 'Hoy'}</Text>
                    <Text style={[styles.tableCell, { flex: 1, textAlign: "right", fontWeight: "700" }]}>{formatCurrency(p.amount)}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>Sin movimientos registrados hoy.</Text>
              )}
            </View>
          </View>

          {/* Right Table: Arrears Analysis */}
          <View style={styles.tableColumn}>
            <View style={styles.sectionHeader}>
              <AlertCircle size={16} color={colors.danger} />
              <Text style={[styles.sectionTitleText, { color: colors.danger }]}>ANÁLISIS DE MORA Y ATRASOS</Text>
            </View>
            <View style={styles.table}>
              <View style={[styles.tableHeader, { borderBottomColor: colors.danger + '30' }]}>
                <Text style={[styles.tableHeaderText, { flex: 2 }]}>CLIENTE</Text>
                <Text style={[styles.tableHeaderText, { flex: 1, textAlign: "center" }]}>DÍAS</Text>
                <Text style={[styles.tableHeaderText, { flex: 1.2, textAlign: "right" }]}>SALDO</Text>
              </View>
              {overdueClients.length > 0 ? (
                overdueClients.slice(0, 15).map((c, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={[styles.tableCell, { flex: 2 }]} numberOfLines={1}>{c.clientName}</Text>
                    <View style={[styles.moraBadge, { backgroundColor: c.daysOverdue > 5 ? colors.danger : colors.warning }]}>
                      <Text style={styles.moraText}>{c.daysOverdue}d</Text>
                    </View>
                    <Text style={[styles.tableCell, { flex: 1.2, textAlign: "right", color: '#444', fontWeight: "700" }]}>{formatCurrency(c.balance)}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>Cartera 100% al día.</Text>
              )}
            </View>
          </View>
        </View>

        {/* Official Footer */}
        <View style={styles.footer}>
          <View style={styles.footerSeal}>
            <Text style={styles.sealText}>DOCUMENTO ELECTRÓNICO ORIGINAL</Text>
          </View>
          <Text style={styles.footerNote}>
            Este documento representa la consolidación financiera del día en el sistema PrestaHD. 
            Verificado por auditoría digital a las {new Date().toLocaleTimeString()}.
          </Text>
          <View style={styles.footerSignature}>
            <View style={styles.sigLine} />
            <Text style={styles.sigText}>Firma del Responsable</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 1588, // Double resolution (A4 @ 192 DPI)
    minHeight: 2246,
    paddingBottom: 120,
  },
  header: {
    padding: 120,
    paddingBottom: 100,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 40,
  },
  brandName: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 4,
  },
  reportTagBox: {
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  reportTag: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 2,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 72,
    fontWeight: "900",
    letterSpacing: -3,
    marginBottom: 30,
  },
  headerInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    opacity: 0.85,
  },
  headerDate: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "600",
  },
  headerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.4)",
    marginHorizontal: 30,
  },
  headerStatus: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "600",
  },
  content: {
    padding: 120,
    paddingTop: 100,
  },
  kpiContainer: {
    flexDirection: "row",
    gap: 50,
    marginBottom: 100,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 60,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: "#f0f0f0",
  },
  kpiLabel: {
    fontSize: 20,
    color: "#999",
    fontWeight: "800",
    letterSpacing: 2.4,
    marginBottom: 24,
  },
  kpiValue: {
    fontSize: 64,
    fontWeight: "900",
    marginBottom: 10,
  },
  kpiSub: {
    fontSize: 22,
    color: "#bbb",
    fontWeight: "600",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 40,
    gap: 20,
  },
  sectionTitleText: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1a1a1a",
    letterSpacing: 1.6,
  },
  flowCard: {
    backgroundColor: "#fcfcfc",
    borderRadius: 40,
    padding: 70,
    borderWidth: 2,
    borderColor: "#eee",
    marginBottom: 100,
  },
  flowRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  flowLabel: {
    fontSize: 26,
    color: "#555",
    fontWeight: "600",
  },
  flowValue: {
    fontSize: 30,
    fontWeight: "800",
  },
  divider: {
    height: 2,
    backgroundColor: "#eee",
    marginVertical: 30,
  },
  flowRowTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  flowLabelTotal: {
    fontSize: 28,
    color: "#000",
    fontWeight: "900",
  },
  flowValueTotal: {
    fontSize: 48,
    fontWeight: "900",
    color: "#000",
  },
  tablesContainer: {
    flexDirection: "row",
    gap: 60,
    marginBottom: 120,
  },
  tableColumn: {
    flex: 1,
  },
  table: {
    backgroundColor: "#fff",
    borderRadius: 36,
    borderWidth: 2,
    borderColor: "#eee",
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    padding: 40,
    backgroundColor: "#fafafa",
    borderBottomWidth: 2,
    borderBottomColor: "#eee",
  },
  tableHeaderText: {
    fontSize: 18,
    fontWeight: "900",
    color: "#888",
    letterSpacing: 1,
  },
  tableRow: {
    flexDirection: "row",
    padding: 40,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "#f5f5f5",
  },
  tableCell: {
    fontSize: 26,
    color: "#222",
    fontWeight: "600",
  },
  moraBadge: {
    flex: 1,
    maxWidth: 90,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
    marginHorizontal: 20,
  },
  moraText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "900",
  },
  emptyText: {
    padding: 80,
    textAlign: "center",
    color: "#ccc",
    fontSize: 24,
    fontStyle: "italic",
  },
  footer: {
    marginTop: 60,
    alignItems: "center",
  },
  footerSeal: {
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: "#eee",
    backgroundColor: "#f9f9f9",
    marginBottom: 40,
  },
  sealText: {
    fontSize: 18,
    fontWeight: "900",
    color: "#aaa",
    letterSpacing: 4,
  },
  footerNote: {
    fontSize: 22,
    color: "#999",
    textAlign: "center",
    lineHeight: 36,
    maxWidth: "80%",
    marginBottom: 80,
  },
  footerSignature: {
    alignItems: "center",
    marginTop: 40,
  },
  sigLine: {
    width: 440,
    height: 2,
    backgroundColor: "#ddd",
    marginBottom: 20,
  },
  sigText: {
    fontSize: 22,
    color: "#888",
    fontWeight: "700",
    letterSpacing: 2,
  },
});
