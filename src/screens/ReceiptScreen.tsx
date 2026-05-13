import React, { useRef, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Platform,
  Linking,
  Alert,
  ActivityIndicator,
} from "react-native";
import { ChevronLeft, Share2, MessageSquare } from "lucide-react-native";
import { captureRef } from "react-native-view-shot";
import Share from "react-native-share";
import { shareImageToWhatsApp } from "../utils/whatsAppShare";
import { LoanReceipt } from "../components/LoanReceipt";
import { useAlert } from "../contexts/AlertContext";
import { useTheme } from "../contexts/ThemeContext";

export const ReceiptScreen = ({ route, navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { loan, paymentInfo, type = "payment" } = route?.params || {};
  const receiptRef = useRef<View>(null);
  const { showAlert } = useAlert();
  const [isSharing, setIsSharing] = useState(false);

  if (!loan && !route?.params?.loanId) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: colors.text, fontWeight: "800" }}>No se encontraron datos del recibo.</Text>
        <TouchableOpacity 
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Text style={{ color: colors.text, fontWeight: "900" }}>Volver</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const handleShare = async () => {
    try {
      setIsSharing(true);
      const uri = await captureRef(receiptRef, {
        format: "png",
        quality: 1,
      });

      const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
      const phone = loan?.clientPhone || loan?.phone || "";
      const cleanPhone = normalizePhoneForWhatsApp(phone);

      if (cleanPhone && cleanPhone.length >= 10 && Platform.OS === "android") {
        try {
          // Módulo nativo personalizado: envía imagen DIRECTO al contacto
          await shareImageToWhatsApp(uri, cleanPhone, true);
          return;
        } catch (nativeErr) {
          console.log("Native WA share failed, trying react-native-share fallback", nativeErr);
          try {
            await Share.shareSingle({
              title: "Recibo Digital",
              url: uri,
              social: Share.Social.WHATSAPPBUSINESS,
              whatsAppNumber: cleanPhone,
            });
            return;
          } catch (e1) {
            try {
              await Share.shareSingle({
                title: "Recibo Digital",
                url: uri,
                social: Share.Social.WHATSAPP,
                whatsAppNumber: cleanPhone,
              });
              return;
            } catch (e2) {
              console.log("All WhatsApp direct shares failed, falling back to generic share");
            }
          }
        }
      }

      // Generic fallback (contact picker)
      await Share.open({
        title: "Recibo Digital",
        url: uri,
        type: "image/png"
      });
    } catch (error) {
      console.error(error);
      showAlert({
        title: "Error",
        message: "No se pudo generar el recibo para compartir",
        type: "error",
      });
    } finally {
      setIsSharing(false);
    }
  };

  const handleSendText = async () => {
    try {
      const currency = loan?.currency || "S/.";
      const isDisbursement = type === "disbursement";
      const isFine = type === "fine";
      
      // Safe values
      const pAmount = paymentInfo?.amount ?? (isDisbursement ? (loan?.amount || loan?.totalAmount || 0) : 0);
      const rawDate = paymentInfo?.date || new Date().toISOString();
      const pDate = typeof rawDate === "string" && rawDate.length === 10 && rawDate.includes("-")
        ? rawDate.split("-").reverse().join("/")
        : new Date(rawDate).toLocaleDateString("es-PE");
      const pMethod = paymentInfo?.method || (isDisbursement ? "DESEMBOLSO" : "EFECTIVO");
      const pRemaining = loan?.remainingBalance ?? loan?.balance ?? (isDisbursement ? (loan?.amount || loan?.totalAmount || 0) : 0);
      const phone = loan?.clientPhone || loan?.phone || "";

      const message = isFine 
        ? `*🚨 ADVERTENCIA DE INCUMPLIMIENTO - PRESTAHD PRO*\n\n` +
          `👤 *Cliente:* ${loan?.clientName || "Cliente"}\n` +
          `⚠️ *Estado:* ATRASO DETECTADO\n` +
          `📊 *Total Préstamo:* ${currency} ${Number(loan?.totalAmount || loan?.amount || 0).toFixed(2)}\n` +
          `💵 *Cuota por Pagar:* ${currency} ${Number(loan?.installmentAmount || 0).toFixed(2)}\n` +
          `💰 *Saldo Pendiente:* ${currency} ${Number(loan?.remainingBalance || 0).toFixed(2)}\n` +
          (loan?.overdueDates ? `📅 *Fechas Vencidas:* ${loan.overdueDates}\n` : `📅 *Fecha Limite:* ${pDate}\n`) +
          `🔢 *Cuotas Atrasadas:* ${loan?.installmentsBehind || "varias"}\n\n` +
          `*IMPORTANTE:* El incumplimiento de sus pagos genera multas y afecta su historial. Por favor, regularice su situación a la brevedad.`
        : `*PRESTAHD PRO - COMPROBANTE DIGITAL*\n\n` +
          `👤 *Cliente:* ${loan?.clientName || "Cliente"}\n` +
          `💰 *Tipo:* ${isDisbursement ? "DESEMBOLSO" : "PAGO RECIBIDO"}\n` +
          `📊 *Total Préstamo:* ${currency} ${Number(loan?.totalAmount || loan?.amount || 0).toFixed(2)}\n` +
          `📅 *Frecuencia:* ${(loan?.frequency || "diario").toUpperCase()}\n` +
          (paymentInfo?.installmentNum ? `🔢 *Cuota:* #${paymentInfo.installmentNum}\n` : "") +
          `💵 *Monto:* ${currency} ${Number(pAmount || 0).toFixed(2)}\n` +
          `📅 *Fecha:* ${pDate}\n` +
          `💳 *Método:* ${pMethod}\n` +
          `📉 *Saldo Restante:* ${currency} ${Number(pRemaining || 0).toFixed(2)}\n\n` +
          `*¡Gracias por su puntualidad!*`;

      const { normalizePhoneForWhatsApp } = require("../utils/phoneUtils");
      const cleanPhone = normalizePhoneForWhatsApp(phone);
      
      if (!cleanPhone || cleanPhone.length < 10) {
        return showAlert({ 
          title: "Número No Válido", 
          message: `El número "${phone || "Vacío"}" es inválido. Asegúrate de que tenga 9 dígitos o incluya el código de país.`, 
          type: "warning" 
        });
      }

      const url = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
      
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        const webUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
        await Linking.openURL(webUrl);
      }
    } catch (error) {
      showAlert({ title: "Error", message: "No se pudo enviar el mensaje de texto", type: "error" });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>RECIBO DIGITAL</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View ref={receiptRef} collapsable={false} style={styles.receiptContainer}>
          <LoanReceipt loan={loan} paymentInfo={paymentInfo} type={type} />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.textBtn} onPress={handleSendText}>
          <MessageSquare size={20} color={colors.primary} />
          <Text style={styles.textBtnText}>Enviar por WhatsApp</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.shareBtn} onPress={handleShare} disabled={isSharing}>
          {isSharing ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Share2 size={20} color={colors.onPrimary} />
          )}
          <Text style={styles.shareBtnText}>{isSharing ? "Preparando..." : "Enviar Recibo al Cliente"}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 12 : 15,
    paddingBottom: 15,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
  scrollContent: {
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  receiptContainer: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
    backgroundColor: colors.card,
    borderRadius: 24,
    overflow: "hidden",
  },
  footer: {
    padding: 24,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.separator,
    gap: 14,
  },
  textBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.primaryDim,
    gap: 12,
  },
  textBtnText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  shareBtn: {
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 20,
    gap: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  shareBtnText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});
