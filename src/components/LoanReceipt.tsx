import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Dimensions, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { CheckCircle2, AlertTriangle, Clock } from "lucide-react-native";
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

  const totalInstallments = loan?.installments || loan?.totalInstallments || 24;
  
  // DEDUPLICATE: Evitar "fantasmas" (múltiples entradas para el mismo día)
  const dedupedMap = new Map();
  (loan?.schedule || []).forEach((s: any) => {
    if (s.date) dedupedMap.set(String(s.date).trim(), s);
  });
  const schedule = Array.from(dedupedMap.values());

  const disbursementDate = loan?.startDate ? loan.startDate.split("T")[0] : null;
  
  // RECONSTRUCTION: ACCURATE COUNT (Mirroring LoanService)
  const paidItems = schedule.filter((s: any) => 
    s.status === "paid" && (disbursementDate ? String(s.date).trim() !== String(disbursementDate).trim() : true)
  );
  const paidInstallments = paidItems.length;

  const overdueItems = schedule.filter((s: any) => s.status === "overdue");
  const overdueCount = overdueItems.length;
  const progressPercent = Math.min(Math.round((paidInstallments / totalInstallments) * 100), 100);

  const totalMoneyPaid = paidItems.reduce((sum, s) => sum + (Number(s.paidAmount) || 0), 0);
  const capitalAmount = Number(loan?.amount || 0).toFixed(2);

  const formatDate = (dateString: any) => {
    if (!dateString) return "N/A";
    let d: Date;
    
    if (typeof dateString === "string" && dateString.length === 10 && dateString.includes("-")) {
      // Force noon to avoid timezone shift to previous day
      d = new Date(dateString + "T12:00:00");
    } else {
      d = new Date(dateString);
    }

    if (isNaN(d.getTime())) return String(dateString);
    
    const date = d.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
    const time = d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: true });
    
    // Si la cadena original no traía hora (length 10), solo mostramos la fecha
    if (typeof dateString === "string" && dateString.length === 10) {
      return date;
    }
    
    return `${date} • ${time}`;
  };

  const mainAmount = Number(
    paymentInfo?.amount ||
    (isDisbursement ? (loan?.totalAmount || loan?.amount) : 0) ||
    loan?.balance || 0
  ).toFixed(2);

  const remainingBalance = Number(loan?.remainingBalance ?? loan?.balance ?? 0).toFixed(2);
  const totalLoan = Number(loan?.totalAmount || loan?.amount || 0).toFixed(2);

  // ─── FINE / AVISO DE MORA ───────────────────────────────────────────────────
  if (isFine) {
    return (
      <View style={s.outerWrap}>
        <LinearGradient colors={["#1a0505", "#0d0000"]} style={s.card}>
          {/* Red header bar */}
          <LinearGradient colors={["#ef4444", "#b91c1c"]} style={s.fineTopBar}>
            <AlertTriangle size={14} color="#fff" />
            <Text style={s.fineTopBarText}>AVISO DE MORA</Text>
            <Clock size={14} color="#fff" />
          </LinearGradient>
          
          {/* Brand row */}
          <View style={s.brandRow}>
            <Image source={require("../../assets/logo.png")} style={s.logo} resizeMode="contain" />
            <View style={{ flex: 1 }}>
              <Text style={s.brandName}>PRESTAHD PRO</Text>
              <Text style={s.brandSub}>SISTEMA DE GESTIÓN DE CARTERA</Text>
            </View>
          </View>

          {/* ATRASO DETECTADO banner */}
          <View style={s.fineBanner}>
            <AlertTriangle size={22} color="#ef4444" />
            <Text style={s.fineBannerText}>ATRASO DETECTADO</Text>
          </View>
          <Text style={s.fineWarning}>
            SU CUENTA PRESENTA INCUMPLIMIENTO. REGULARICE SU SITUACIÓN DE INMEDIATO PARA EVITAR MULTAS Y DAÑO A SU HISTORIAL.
          </Text>

          {/* Main amount */}
          <View style={s.fineAmountBox}>
            <Text style={s.amountLabel}>SALDO EXIGIBLE</Text>
            <Text style={s.fineAmountValue}>{localization.currency} {mainAmount}</Text>
          </View>

          {/* Data grid */}
          <View style={s.grid}>
            <Row label="CLIENTE" value={(loan?.clientName || "CLIENTE").toUpperCase()} />
            <Row label="CUOTA DIARIA" value={`${localization.currency} ${Number(loan?.installmentAmount || 0).toFixed(2)}`} valueColor="#ef4444" />
            <Row label="TOTAL PRÉSTAMO" value={`${localization.currency} ${totalLoan}`} />
            <Row label="FECHA INICIO" value={loan?.startDate ? loan.startDate.split("T")[0] : "N/A"} />
            <Row label="DÍAS ATRASADOS" value={loan?.overdueDates || "Varios"} valueColor="#ef4444" />
            <Row label="TOTAL PAGADO" value={`${localization.currency} ${totalMoneyPaid.toFixed(2)}`} valueColor="#4ade80" />
          </View>

          <View style={s.fineDivider} />
          <Text style={s.footNote}>Generado por PrestaHD Pro • SOLUCIONES FINANCIERAS</Text>
        </LinearGradient>
      </View>
    );
  }

  // ─── PAYMENT / DISBURSEMENT ─────────────────────────────────────────────────
  return (
    <View style={s.outerWrap}>
      <LinearGradient colors={["#0a1f2c", "#051410"]} style={s.card}>
        {/* Header */}
        <View style={s.headerRow}>
          <Image source={require("../../assets/logo.png")} style={s.logo} resizeMode="contain" />
          <View style={{ flex: 1 }}>
            <Text style={s.brandName}>PRESTAHD PRO</Text>
            <Text style={s.brandSub}>SISTEMA DE GESTIÓN DE CARTERA</Text>
          </View>
          <View style={s.validBadge}>
            <CheckCircle2 size={10} color="#00e5ff" />
            <Text style={s.validBadgeText}>VÁLIDO</Text>
          </View>
        </View>

        {/* Type label */}
        <View style={s.typeBar}>
          <Text style={s.typeText}>{isDisbursement ? "DESEMBOLSO DE CRÉDITO" : "COMPROBANTE DE ABONO"}</Text>
        </View>

        {/* Main amount */}
        <View style={s.amountBox}>
          <Text style={s.amountLabel}>{isDisbursement ? "TOTAL A PAGAR" : "MONTO ABONADO"}</Text>
          <Text style={s.amountValue}>{localization.currency} {mainAmount}</Text>
          <View style={s.divider} />
          <View style={s.balRow}>
            <Text style={s.balLabel}>SALDO PENDIENTE</Text>
            <Text style={s.balValue}>{localization.currency} {remainingBalance}</Text>
          </View>
        </View>

        {/* Data grid */}
        <View style={s.grid}>
          <Row label="CLIENTE" value={(loan?.clientName || "CLIENTE").toUpperCase()} />
          <Row label="FECHA Y HORA" value={formatDate(paymentInfo?.date || new Date().toISOString())} />
          {isDisbursement ? (
            <>
              <Row label="TOTAL PRÉSTAMO" value={`${localization.currency} ${totalLoan}`} />
              <Row label="MONTO ENTREGADO" value={`${localization.currency} ${capitalAmount}`} valueColor="#4ade80" />
              <Row label="FRECUENCIA" value={(loan?.frequency || "DIARIO").toUpperCase()} />
            </>
          ) : (
            <>
              <Row label="VALOR CUOTA" value={`${localization.currency} ${Number(loan?.installmentAmount || 0).toFixed(2)}`} />
              <Row label="MÉTODO" value={(paymentInfo?.method || "EFECTIVO").toUpperCase()} />
              <Row label="PAGOS REALIZADOS" value={`${paidInstallments} de ${totalInstallments}`} />
              <Row label="MONTO ABONADO" value={`${localization.currency} ${mainAmount}`} valueColor="#4ade80" />
              <Row label="TOTAL PAGADO" value={`${localization.currency} ${totalMoneyPaid.toFixed(2)}`} valueColor="#00e5ff" />
              <Row label="TOTAL PRÉSTAMO" value={`${localization.currency} ${totalLoan}`} />
              <Row label="PENDIENTE" value={`${localization.currency} ${remainingBalance}`} valueColor="#ef4444" />
            </>
          )}
        </View>

        {/* ─── PAYMENT COVERAGE DETAILS (Audit List) ────────────────── */}
        {!isDisbursement && !isFine && schedule.length > 0 && (
          <View style={[s.overdueBox, { backgroundColor: "rgba(0, 229, 255, 0.05)", borderColor: "rgba(0, 229, 255, 0.2)", marginBottom: 15 }]}>
             <View style={s.overdueHeader}>
               <CheckCircle2 size={14} color="#00e5ff" />
               <Text style={[s.overdueHeaderText, { color: "#00e5ff" }]}>FECHAS CUBIERTAS EN ESTE PRÉSTAMO</Text>
             </View>
             <Text style={[s.overdueDatesText, { color: "rgba(255,255,255,0.8)", fontSize: 11, marginTop: 4 }]}>
               {schedule
                 .filter((inst: any) => 
                   inst.status === "paid" && 
                   Number(inst.paidAmount) > 0 && 
                   inst.date &&
                   (disbursementDate ? String(inst.date).trim() !== String(disbursementDate).trim() : true)
                 )
                 .map((inst: any) => String(inst.date).trim().split("-").reverse().slice(0, 2).join("/"))
                 .join(", ")}
             </Text>
          </View>
        )}

        {/* ─── OVERDUE INFO (Enhanced) - Now based on Red boxes count ─────────────────── */}
        {overdueCount > 0 && (
          <View style={[s.overdueBox, { marginTop: 5 }]}>
             <View style={s.overdueHeader}>
               <AlertTriangle size={12} color="#ef4444" />
               <Text style={[s.overdueHeaderText, { fontSize: 10 }]}>CUOTAS ATRASADAS (ROJO)</Text>
             </View>
             <Text style={[s.overdueCountText, { fontSize: 10, fontWeight: '900', color: '#ef4444' }]}>
               Total de días atrasados: {overdueCount} cuota(s).
             </Text>
             <Text style={[s.overdueDatesText, { fontSize: 9 }]}>
               FECHAS: {schedule.filter((s:any) => s.status === 'overdue').map((s:any) => String(s.date).trim().split('-').reverse().slice(0, 2).join('/')).join(', ')}
             </Text>
          </View>
        )}

        {/* Progress bar */}
        <View style={s.progressWrap}>
          <View style={s.progressMeta}>
            <Text style={s.progressLabel}>PROGRESO DEL PRÉSTAMO</Text>
            <Text style={s.progressPct}>{progressPercent}%</Text>
          </View>
          <View style={s.barBg}>
            <View style={[s.barFill, { width: `${progressPercent}%` as any }]} />
          </View>
        </View>

        <View style={s.divider} />
        <Text style={s.footNote}>Generado por PrestaHD Pro • SOLUCIONES FINANCIERAS</Text>
      </LinearGradient>
    </View>
  );
};

// ─── Small reusable row ──────────────────────────────────────────────────────
const Row = ({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) => (
  <View style={s.rowItem}>
    <Text style={s.rowLabel}>{label}</Text>
    <Text style={[s.rowValue, valueColor ? { color: valueColor } : {}]} numberOfLines={2}>{value}</Text>
  </View>
);

// ─── Styles ──────────────────────────────────────────────────────────────────
const CARD_W = width * 0.88;

const s = StyleSheet.create({
  outerWrap: { alignItems: "center", paddingVertical: 6, backgroundColor: "#000" },
  card: { width: CARD_W, borderRadius: 28, padding: 18, borderWidth: 1.2, borderColor: "#ffffff15" },

  // Fine top bar
  fineTopBar: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 8, borderRadius: 12, marginBottom: 12 },
  fineTopBarText: { color: "#fff", fontSize: 12, fontWeight: "900", letterSpacing: 1.5 },

  // Brand
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  logo: { width: 36, height: 36, borderRadius: 8, backgroundColor: "#fff" },
  brandName: { color: "#fff", fontSize: 13, fontWeight: "900", letterSpacing: 0.5 },
  brandSub: { color: "rgba(255,255,255,0.4)", fontSize: 7, fontWeight: "800", letterSpacing: 0.8 },

  // Valid badge
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  validBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(0,229,255,0.12)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  validBadgeText: { color: "#00e5ff", fontSize: 8, fontWeight: "900" },

  // Type bar
  typeBar: { backgroundColor: "rgba(255,255,255,0.05)", paddingVertical: 7, borderRadius: 10, alignItems: "center", marginBottom: 12 },
  typeText: { color: "rgba(255,255,255,0.7)", fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },

  // Amount box (payment)
  amountBox: { backgroundColor: "rgba(255,255,255,0.03)", borderRadius: 16, padding: 14, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", marginBottom: 12 },
  amountLabel: { color: "rgba(255,255,255,0.45)", fontSize: 9, fontWeight: "800", marginBottom: 4 },
  amountValue: { color: "#fff", fontSize: 28, fontWeight: "900", letterSpacing: -1 },
  divider: { height: 1, width: "100%", backgroundColor: "rgba(255,255,255,0.07)", marginVertical: 10 },
  balRow: { flexDirection: "row", justifyContent: "space-between", width: "100%" },
  balLabel: { color: "rgba(255,255,255,0.4)", fontSize: 8, fontWeight: "800" },
  balValue: { color: "#facc15", fontSize: 13, fontWeight: "900" },

  // Fine amount box
  fineBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 6 },
  fineBannerText: { color: "#ef4444", fontSize: 20, fontWeight: "900", letterSpacing: 2 },
  fineWarning: { color: "rgba(239,68,68,0.8)", fontSize: 8, fontWeight: "700", textAlign: "center", marginBottom: 12, lineHeight: 12 },
  fineAmountBox: { backgroundColor: "rgba(239,68,68,0.1)", borderRadius: 14, padding: 12, alignItems: "center", borderWidth: 1, borderColor: "#ef444450", marginBottom: 12 },
  fineAmountValue: { color: "#ef4444", fontSize: 30, fontWeight: "900", letterSpacing: -1 },
  fineDivider: { height: 1, backgroundColor: "rgba(239,68,68,0.2)", marginVertical: 10 },

  // Grid
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 },
  rowItem: { width: "47.5%", backgroundColor: "rgba(255,255,255,0.03)", borderRadius: 12, padding: 10, borderWidth: 1.2, borderColor: "rgba(255,255,255,0.08)" },
  rowLabel: { color: "rgba(255,255,255,0.35)", fontSize: 7, fontWeight: "900", marginBottom: 3 },
  rowValue: { color: "#fff", fontSize: 11, fontWeight: "800" },

  // Progress
  progressWrap: { marginBottom: 10 },
  progressMeta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 5 },
  progressLabel: { color: "rgba(255,255,255,0.35)", fontSize: 8, fontWeight: "900" },
  progressPct: { color: "#4ade80", fontSize: 10, fontWeight: "900" },
  barBg: { height: 5, backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 3, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: "#4ade80", borderRadius: 3 },

  // Overdue Box Styles
  overdueBox: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.3)",
    marginBottom: 12,
  },
  overdueHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  overdueHeaderText: {
    color: "#ef4444",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  overdueCountText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 10,
    fontWeight: "700",
    marginBottom: 4,
  },
  overdueDatesText: {
    color: "#ef4444",
    fontSize: 10,
    fontWeight: "900",
  },

  // Footer
  footNote: { color: "rgba(255,255,255,0.25)", fontSize: 7, textAlign: "center", fontWeight: "700" },
});
