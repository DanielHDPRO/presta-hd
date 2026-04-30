import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Dimensions, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { CheckCircle2 } from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const { width } = Dimensions.get("window");

interface LoanReceiptProps {
  loan: any;
  paymentInfo?: any;
  type?: "payment" | "disbursement" | "fine";
}

export const LoanReceipt = ({ loan, paymentInfo, type = "payment" }: LoanReceiptProps) => {
  const [localization, setLocalization] = useState({ currency: "S/.", code: "+51" });

  useEffect(() => {
    const loadLocalization = async () => {
      const saved = await AsyncStorage.getItem("userCountry");
      if (saved) {
        const parsed = JSON.parse(saved);
        setLocalization({ currency: parsed.currency, code: parsed.code });
      }
    };
    loadLocalization();
  }, []);

  const isDisbursement = type === "disbursement";
  const isFine = type === "fine";
  // Calculate progress
  const totalInstallments = loan?.installments || loan?.totalInstallments || 24;
  let paidInstallments = loan?.paidInstallments ?? 0;
  
  // If not provided, calculate from schedule
  if (!loan?.paidInstallments && loan?.schedule) {
    paidInstallments = loan.schedule.filter((s: any) => s.status === "paid").length;
  }
  
  const progressPercent = Math.min(Math.round((paidInstallments / totalInstallments) * 100), 100);

  const formatDate = (dateString: string) => {
    if (!dateString) return "N/A";
    // Just extract the date part (YYYY-MM-DD) if it's an ISO string
    return dateString.split("T")[0];
  };

  return (
    <View style={styles.outerContainer}>
      <LinearGradient
        colors={["#0a1f2c", "#061a15", "#051410"]}
        style={styles.container}
      >
        {/* Header Section */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image 
              source={require("../../assets/logo.png")} 
              style={styles.logoImage} 
              resizeMode="contain" 
            />
          </View>
          <View>
            <Text style={styles.brandName}>PRESTAHD PRO</Text>
            <Text style={[styles.receiptTag, isFine && { color: "#ef4444" }]}>
              {isFine ? "ADVERTENCIA POR INCUMPLIMIENTO" : isDisbursement ? "COMPROBANTE DE DESEMBOLSO" : "COMPROBANTE DE PAGO DIGITAL"}
            </Text>
          </View>
        </View>

        {/* Balance Section */}
        <View style={[styles.balanceBox, isFine && { borderColor: "#ef4444" }]}>
          <Text style={[styles.balanceLabel, isFine && { color: "#ef4444" }]}>
            {isFine ? "SALDO PENDIENTE" : isDisbursement ? "MONTO ENTREGADO" : "SALDO RESTANTE"}
          </Text>
          <Text style={styles.balanceValue}>
            {localization.currency} {Number(isDisbursement ? loan?.amount : loan?.remainingBalance || 0).toFixed(2)}
          </Text>
        </View>

        {/* Success Banner */}
        <View style={[styles.successBanner, isFine && { backgroundColor: "#ef444415", borderColor: "#ef444430" }]}>
          <CheckCircle2 size={18} color={isFine ? "#ef4444" : "#00e5ff"} />
          <Text style={[styles.successText, isFine && { color: "#ef4444" }]}>
            {isFine ? "⚠️ ESTA CUOTA NO FUE PAGADA" : isDisbursement ? "PRÉSTAMO ENTREGADO EXITOSAMENTE" : "ABONO RECIBIDO EXITOSAMENTE"}
          </Text>
        </View>

        {/* Payment Method Badge */}
        <View style={styles.badgeContainer}>
          <View style={[styles.methodBadge, isFine && { backgroundColor: "#450a0a", borderColor: "#ef444450" }]}>
            <Text style={[styles.methodText, isFine && { color: "#ef4444" }]}>
              {isFine ? "⚠️ MULTA PENDIENTE" : isDisbursement ? "💰 DESEMBOLSO" : `💜 ${paymentInfo?.method?.toUpperCase() || "YAPE"}`}
            </Text>
          </View>
        </View>

        {/* Details Grid */}
        <View style={styles.detailsContainer}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>CLIENTE</Text>
            <Text style={[styles.detailValue, styles.clientName]}>
              {loan?.clientName?.toUpperCase() || "CLIENTE NO ENCONTRADO"}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>PRÉSTAMO ORIGINAL</Text>
            <Text style={styles.detailValue}>{localization.currency} {Number(loan?.totalAmount || 0).toFixed(2)}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>FECHA DE PAGO</Text>
            <Text style={styles.detailValue}>{formatDate(paymentInfo?.date || new Date().toISOString())}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{isFine ? "ESTADO DE CUOTA" : "MONTO ABONADO"}</Text>
            <Text style={[styles.detailValue, styles.paidAmount, isFine && { color: "#ef4444" }]}>
              {isFine ? "⚠️ MORA DETECTADA" : `${localization.currency} ${Number(paymentInfo?.amount || 0).toFixed(2)}`}
            </Text>
          </View>

          {isFine && loan?.overdueDates && (
            <View style={[styles.detailRow, { flexDirection: 'column', alignItems: 'flex-start', gap: 5 }]}>
              <Text style={styles.detailLabel}>FECHAS INCUMPLIDAS</Text>
              <Text style={[styles.detailValue, { color: "#ef4444", fontSize: 11 }]}>{loan.overdueDates}</Text>
            </View>
          )}

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>INICIO PRÉSTAMO</Text>
            <Text style={styles.detailValue}>{formatDate(loan?.startDate || "")}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>FRECUENCIA</Text>
            <Text style={styles.detailValue}>{loan?.frequency || "Diario"}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{isFine ? "CUOTA FALLIDA" : "CUOTAS PAGADAS"}</Text>
            <Text style={styles.detailValue}>
              {paymentInfo?.installmentNum || paidInstallments} / {totalInstallments}
            </Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
          </View>
          <Text style={styles.progressText}>{progressPercent}% completado</Text>
        </View>

        <View style={styles.footerDivider} />

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={[styles.footerThanks, isFine && { color: "#ef4444" }]}>
            {isFine ? "¡EVITE CARGOS ADICIONALES!" : "¡GRACIAS POR SU PUNTUALIDAD!"}
          </Text>
          <Text style={styles.footerBrand}>PrestaHD Pro · Gestión Inteligente de Préstamos</Text>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    padding: 10,
    backgroundColor: "#05070a",
  },
  container: {
    width: width * 0.9,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "#1a2e35",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 25,
    gap: 15,
  },
  logoContainer: {
    width: 65,
    height: 65,
    borderRadius: 18,
    backgroundColor: "#0b0e14",
    padding: 2,
    borderWidth: 1,
    borderColor: "#1a2e35",
    overflow: "hidden",
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
  brandName: {
    fontSize: 20,
    fontWeight: "900",
    color: "white",
    letterSpacing: 1,
  },
  receiptTag: {
    fontSize: 10,
    color: "#00e5ff",
    fontWeight: "800",
    textTransform: "uppercase",
    marginTop: 2,
  },
  balanceBox: {
    borderWidth: 1,
    borderColor: "#00e5ff",
    borderRadius: 16,
    padding: 15,
    alignItems: "center",
    marginBottom: 15,
  },
  balanceLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#00e5ff",
    marginBottom: 5,
  },
  balanceValue: {
    fontSize: 32,
    fontWeight: "900",
    color: "white",
  },
  successBanner: {
    backgroundColor: "#00e5ff15",
    borderWidth: 1,
    borderColor: "#00e5ff30",
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    gap: 8,
    marginBottom: 15,
  },
  successText: {
    color: "#00e5ff",
    fontSize: 12,
    fontWeight: "800",
  },
  badgeContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  methodBadge: {
    backgroundColor: "#1e1b4b",
    borderWidth: 1,
    borderColor: "#facc1550",
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: 12,
  },
  methodText: {
    color: "#facc15",
    fontSize: 12,
    fontWeight: "800",
  },
  detailsContainer: {
    gap: 15,
    marginBottom: 25,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  detailLabel: {
    fontSize: 12,
    color: "#94a3b8",
    fontWeight: "600",
  },
  detailValue: {
    fontSize: 13,
    color: "white",
    fontWeight: "700",
  },
  clientName: {
    color: "#facc15",
    fontSize: 14,
  },
  paidAmount: {
    color: "#34d399",
    fontSize: 15,
  },
  progressContainer: {
    marginBottom: 30,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: "#1e293b",
    borderRadius: 4,
    marginBottom: 8,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#00c288",
    borderRadius: 4,
  },
  progressText: {
    fontSize: 10,
    color: "#64748b",
    textAlign: "center",
  },
  footerDivider: {
    height: 1,
    backgroundColor: "#1e293b",
    marginVertical: 20,
  },
  footer: {
    alignItems: "center",
  },
  footerThanks: {
    fontSize: 16,
    fontWeight: "900",
    color: "white",
    marginBottom: 5,
  },
  footerBrand: {
    fontSize: 10,
    color: "#64748b",
  },
});
