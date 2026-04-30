import React, { useRef } from "react";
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
} from "react-native";
import { ChevronLeft, Share2, MessageSquare } from "lucide-react-native";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { LoanReceipt } from "../components/LoanReceipt";
import { useAlert } from "../contexts/AlertContext";
import { useTheme } from "../contexts/ThemeContext";

export const ReceiptScreen = ({ route, navigation }: any) => {
  const { theme, colors } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const { loan, paymentInfo, type = "payment" } = route?.params || {};
  const receiptRef = useRef<View>(null);
  const { showAlert } = useAlert();

  const handleShare = async () => {
    try {
      const uri = await captureRef(receiptRef, {
        format: "png",
        quality: 1,
      });

      if (!(await Sharing.isAvailableAsync())) {
        showAlert({
          title: "Error",
          message: "La función de compartir no está disponible en este dispositivo",
          type: "error",
        });
        return;
      }

      await Sharing.shareAsync(uri);
    } catch (error) {
      console.error(error);
      showAlert({
        title: "Error",
        message: "No se pudo generar el recibo para compartir",
        type: "error",
      });
    }
  };

  const handleSendText = async () => {
    try {
      const currency = loan?.currency || "S/.";
      const isDisbursement = type === "disbursement";
      const isFine = type === "fine";
      
      // Safe values
      const pAmount = paymentInfo?.amount ?? (isDisbursement ? (loan?.amount || loan?.totalAmount || 0) : 0);
      const pDate = paymentInfo?.date || new Date().toLocaleDateString();
      const pMethod = paymentInfo?.method || (isDisbursement ? "DESEMBOLSO" : "EFECTIVO");
      const pRemaining = loan?.remainingBalance ?? (isDisbursement ? (loan?.amount || loan?.totalAmount || 0) : 0);

      const message = isFine 
        ? `*🚨 ADVERTENCIA DE INCUMPLIMIENTO - PRESTAHD PRO*\n\n` +
          `👤 *Cliente:* ${loan?.clientName || "Cliente"}\n` +
          `⚠️ *Estado:* ATRASO DETECTADO\n` +
          `💰 *Saldo Pendiente:* ${currency} ${Number(loan?.remainingBalance || 0).toFixed(2)}\n` +
          (loan?.overdueDates ? `📅 *Fechas Vencidas:* ${loan.overdueDates}\n` : `📅 *Fecha Limite:* ${pDate}\n`) +
          `🔢 *Cuotas Atrasadas:* ${loan?.installmentsBehind || "varias"}\n\n` +
          `*IMPORTANTE:* El incumplimiento de sus pagos genera multas y afecta su historial. Por favor, regularice su situación a la brevedad.`
        : `*PRESTAHD PRO - COMPROBANTE DIGITAL*\n\n` +
          `👤 *Cliente:* ${loan?.clientName || "Cliente"}\n` +
          `💰 *Tipo:* ${isDisbursement ? "DESEMBOLSO" : "PAGO RECIBIDO"}\n` +
          `📅 *Frecuencia:* ${(loan?.frequency || "diario").toUpperCase()}\n` +
          (paymentInfo?.installmentNum ? `🔢 *Cuota:* #${paymentInfo.installmentNum}\n` : "") +
          `💵 *Monto:* ${currency} ${Number(pAmount || 0).toFixed(2)}\n` +
          `📅 *Fecha:* ${pDate}\n` +
          `💳 *Método:* ${pMethod}\n` +
          `📉 *Saldo Restante:* ${currency} ${Number(pRemaining || 0).toFixed(2)}\n\n` +
          `*¡Gracias por su puntualidad!*`;

      const phone = loan?.clientPhone ? loan.clientPhone.replace(/[^0-9]/g, "") : "";
      
      if (!phone || phone.length < 8) {
        return showAlert({ 
          title: "Número No Válido", 
          message: `El número "${phone || "Vacío"}" es muy corto para WhatsApp. Asegúrate de incluir el código de país (Ej: 51 para Perú).`, 
          type: "warning" 
        });
      }

      if (phone.length === 9 && phone.startsWith("9")) {
        return showAlert({
          title: "Falta Código de País",
          message: "Al número le falta el código de país (Ej: 51). Por favor edita el cliente y agrégalo para poder enviar el recibo.",
          type: "warning"
        });
      }

      const url = `whatsapp://send?phone=${phone}&text=${encodeURIComponent(message)}`;
      
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        const webUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
        await Linking.openURL(webUrl);
      }
    } catch (error) {
      showAlert({ title: "Error", message: "No se pudo enviar el mensaje de texto", type: "error" });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Vista Previa de Recibo</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View ref={receiptRef} collapsable={false}>
          <LoanReceipt loan={loan} paymentInfo={paymentInfo} type={type} />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.textBtn} onPress={handleSendText}>
          <MessageSquare size={20} color={colors.primary} />
          <Text style={styles.textBtnText}>Enviar Texto Rápido</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
          <Share2 size={20} color={colors.background} />
          <Text style={styles.shareBtnText}>Enviar Comprobante (Imagen)</Text>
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) + 15 : 15,
    paddingBottom: 15,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
  },
  scrollContent: {
    paddingVertical: 20,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 12,
  },
  textBtn: {
    backgroundColor: "transparent",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#00e5ff30",
    gap: 10,
  },
  textBtnText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "700",
  },
  shareBtn: {
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 10,
  },
  shareBtnText: {
    color: colors.background,
    fontSize: 16,
    fontWeight: "800",
  },
});
