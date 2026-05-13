import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import {
  ArrowLeft,
  Database,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { useAlert } from "../contexts/AlertContext";
import { db, auth } from "../firebase";
import { LoanService } from "../services/LoanService";
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import { 
  FileDown, 
  FileUp, 
  ShieldCheck, 
  Smartphone,
  HardDrive,
  FileSpreadsheet
} from "lucide-react-native";

export const DatabaseScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const { profile } = useAuth();
  const { showAlert } = useAlert();
  const [isRepairing, setIsRepairing] = useState(false);

  const handleRepairData = async () => {
    showAlert({
      title: "Reparar Montos en Cero",
      message: "¿Deseas buscar y corregir préstamos que se cambiaron a cero por error? Esto restaurará el saldo original y el calendario si no hay pagos registrados.",
      type: "warning",
      onConfirm: async () => {
        setIsRepairing(true);
        try {
          const uid = auth.currentUser?.uid;
          const targetUid = profile?.ownerId || uid;
          
          const loanSnap = await db.collection("loans")
            .where("ownerId", "==", targetUid)
            .get();
          
          let repairedCount = 0;
          
          for (const loanDoc of loanSnap.docs) {
            const loan = loanDoc.data();
            if (loan.balance === 0 && (loan.totalAmount > 0 || loan.amount > 0)) {
              const paySnap = await db.collection("payments")
                .where("loanId", "==", loanDoc.id)
                .get();
              
              if (paySnap.empty) {
                const restoreBalance = loan.totalAmount || (loan.amount * (1 + (loan.interest || 20) / 100));
                const installmentsNum = parseInt(loan.installments) || 24;
                const instAmount = restoreBalance / installmentsNum;
                const startDate = loan.startDate ? new Date(loan.startDate) : new Date();
                const frequency = loan.frequency || "diario";

                const newSchedule = LoanService.generateSchedule(
                  startDate,
                  installmentsNum,
                  frequency,
                  instAmount
                );

                const endDate = LoanService.calculateEndDate(
                  startDate,
                  installmentsNum,
                  frequency
                );

                const updateData: any = {
                  balance: restoreBalance,
                  totalAmount: restoreBalance,
                  installmentAmount: instAmount,
                  schedule: newSchedule,
                  endDate: endDate,
                  status: "active",
                  updatedAt: new Date().toISOString(),
                  repairedAt: new Date().toISOString(),
                };

                await db.collection("loans").doc(loanDoc.id).set(updateData, { merge: true });
                repairedCount++;
              }
            }
          }
          
          showAlert({ title: "Reparación Finalizada", message: `Se han reparado ${repairedCount} préstamos.`, type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: error.message, type: "error" });
        } finally {
          setIsRepairing(false);
        }
      }
    });
  };

  const handleExportBackup = async () => {
    try {
      setIsRepairing(true);
      const uid = auth.currentUser?.uid;
      const targetUid = profile?.ownerId || uid;

      const clientsSnap = await db.collection("clients").where("ownerId", "==", targetUid).get();
      const loansSnap = await db.collection("loans").where("ownerId", "==", targetUid).get();
      const paymentsSnap = await db.collection("payments").where("ownerId", "==", targetUid).get();

      const backupData = {
        version: "1.0",
        appName: "PrestaHD Native",
        exportDate: new Date().toISOString(),
        clients: clientsSnap.docs.map(d => ({ id: d.id, ...d.data() })),
        loans: loansSnap.docs.map(d => ({ id: d.id, ...d.data() })),
        payments: paymentsSnap.docs.map(d => ({ id: d.id, ...d.data() })),
      };

      const { format } = require("date-fns");
      const todayStr = format(new Date(), "yyyy-MM-dd");
      const fileUri = FileSystem.cacheDirectory + `Backup_PrestaHD_${todayStr}.json`;
      await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(backupData));
      
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: 'Exportar Copia de Seguridad',
        UTI: 'public.json'
      });
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsRepairing(false);
    }
  };

  const handleImportBackup = async () => {
    showAlert({
      title: "Restaurar Copia",
      message: "Selecciona un archivo JSON de respaldo. ¿Deseas continuar?",
      type: "warning",
      onConfirm: async () => {
        try {
          const result = await DocumentPicker.getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
          if (result.canceled) return;

          setIsRepairing(true);
          const fileContent = await FileSystem.readAsStringAsync(result.assets[0].uri);
          const data = JSON.parse(fileContent);

          if (!data.clients || !data.loans) throw new Error("Archivo no válido.");

          const targetUid = profile?.ownerId || auth.currentUser?.uid;
          let count = 0;
          
          for (const client of data.clients) {
             const { id, ...rest } = client;
             await db.collection("clients").doc(id).set({ ...rest, ownerId: targetUid }, { merge: true });
             count++;
          }
          for (const loan of data.loans) {
             const { id, ...rest } = loan;
             await db.collection("loans").doc(id).set({ ...rest, ownerId: targetUid }, { merge: true });
             count++;
          }
          if (data.payments) {
            for (const payment of data.payments) {
               const { id, ...rest } = payment;
               await db.collection("payments").doc(id).set({ ...rest, ownerId: targetUid }, { merge: true });
               count++;
            }
          }

          showAlert({ title: "Éxito", message: `Se han restaurado ${count} registros.`, type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: error.message, type: "error" });
        } finally {
          setIsRepairing(false);
        }
      }
    });
  };

  const handleExportExcel = async () => {
    try {
      setIsRepairing(true);
      const uid = auth.currentUser?.uid;
      const targetUid = profile?.ownerId || uid;

      // 1. Fetch data
      const clientsSnap = await db.collection("clients").where("ownerId", "==", targetUid).get();
      const loansSnap = await db.collection("loans").where("ownerId", "==", targetUid).get();
      const paymentsSnap = await db.collection("payments").where("ownerId", "==", targetUid).get();

      // 2. Prepare Workbook
      const wb = XLSX.utils.book_new();

      // Clients Sheet
      const clientsData = clientsSnap.docs.map(d => {
        const c = d.data();
        return {
          'ID': d.id,
          'Nombre': c.name || '',
          'Teléfono': c.phone || '',
          'Dirección': c.address || '',
          'Fecha Creación': c.createdAt || ''
        };
      });
      const wsClients = XLSX.utils.json_to_sheet(clientsData);
      XLSX.utils.book_append_sheet(wb, wsClients, 'Clientes');

      // Loans Sheet
      const loansData = loansSnap.docs.map(d => {
        const l = d.data();
        return {
          'ID': d.id,
          'ID Cliente': l.clientId || '',
          'Capital': l.amount || 0,
          'Interés (%)': l.interest || 0,
          'Total a Pagar': l.totalAmount || 0,
          'Saldo Pendiente': l.balance || 0,
          'Frecuencia': l.frequency || 'diario',
          'Monto Cuota': l.installmentAmount || 0,
          'Fecha Inicio': l.startDate || ''
        };
      });
      const wsLoans = XLSX.utils.json_to_sheet(loansData);
      XLSX.utils.book_append_sheet(wb, wsLoans, 'Préstamos');

      // Payments Sheet
      const paymentsData = paymentsSnap.docs.map(d => {
        const p = d.data();
        return {
          'ID': d.id,
          'ID Préstamo': p.loanId || '',
          'ID Cliente': p.clientId || '',
          'Monto': p.amount || 0,
          'Fecha': p.date || ''
        };
      });
      const wsPayments = XLSX.utils.json_to_sheet(paymentsData);
      XLSX.utils.book_append_sheet(wb, wsPayments, 'Abonos');

      // 3. Write and Share
      const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
      const { format } = require("date-fns");
      const todayStr = format(new Date(), "yyyy-MM-dd");
      const fileUri = FileSystem.cacheDirectory + `Respaldo_PHP_${todayStr}.xlsx`;
      await FileSystem.writeAsStringAsync(fileUri, wbout, { encoding: FileSystem.EncodingType.Base64 });
      
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: 'Exportar a Excel (PHP)',
        UTI: 'com.microsoft.excel.xlsx'
      });
    } catch (error: any) {
      showAlert({ title: "Error", message: error.message, type: "error" });
    } finally {
      setIsRepairing(false);
    }
  };

  const handleImportExcel = async () => {
    showAlert({
      title: "Restaurar desde Excel (PHP)",
      message: "Selecciona el archivo .xlsx generado por la versión anterior.",
      type: "warning",
      onConfirm: async () => {
        try {
          const result = await DocumentPicker.getDocumentAsync({
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            copyToCacheDirectory: true
          });
          if (result.canceled) return;

          setIsRepairing(true);
          const b64 = await FileSystem.readAsStringAsync(result.assets[0].uri, { encoding: FileSystem.EncodingType.Base64 });
          const workbook = XLSX.read(b64, { type: 'base64' });

          const targetUid = profile?.ownerId || auth.currentUser?.uid;

          const FIELD_MAPS: Record<string, Record<string, string>> = {
            clients: { 'ID': 'id', 'Nombre': 'name', 'Teléfono': 'phone', 'Dirección': 'address', 'Fecha Creación': 'createdAt' },
            loans: { 'ID': 'id', 'ID Cliente': 'clientId', 'Capital': 'amount', 'Interés (%)': 'interest', 'Total a Pagar': 'totalAmount', 'Saldo Pendiente': 'balance', 'Frecuencia': 'frequency', 'Monto Cuota': 'installmentAmount', 'Fecha Inicio': 'startDate' },
            payments: { 'ID': 'id', 'ID Préstamo': 'loanId', 'ID Cliente': 'clientId', 'Monto': 'amount', 'Fecha': 'date' }
          };

          let count = 0;
          for (const sheetName of workbook.SheetNames) {
            const sheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(sheet);
            let col = '';
            if (sheetName === 'Clientes') col = 'clients';
            else if (sheetName === 'Préstamos') col = 'loans';
            else if (sheetName === 'Abonos') col = 'payments';
            else continue;

            const map = FIELD_MAPS[col];
            for (const row of jsonData as any[]) {
              const docData: any = { ...row, ownerId: targetUid };
              Object.keys(row).forEach(h => {
                if (map[h]) { docData[map[h]] = row[h]; delete docData[h]; }
              });
              if (!docData.id) continue;
              if (docData.amount) docData.amount = Number(docData.amount);
              if (docData.interest) docData.interest = Number(docData.interest);
              if (docData.balance) docData.balance = Number(docData.balance);
              if (!docData.status) docData.status = 'active';
              await db.collection(col).doc(String(docData.id)).set(docData, { merge: true });
              count++;
            }
          }
          showAlert({ title: "Éxito", message: `Importados ${count} registros.`, type: "success" });
        } catch (error: any) {
          showAlert({ title: "Error", message: error.message, type: "error" });
        } finally {
          setIsRepairing(false);
        }
      }
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Mantenimiento</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <LinearGradient
          colors={[colors.primary, "#00c288"]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.heroBox}
        >
          <View style={styles.heroIconBox}><Database size={32} color="white" /></View>
          <Text style={styles.heroTitle}>Base de Datos</Text>
          <Text style={styles.heroSub}>Herramientas de recuperación y mantenimiento.</Text>
        </LinearGradient>

        <View style={styles.mainOptions}>
           <Text style={styles.sectionTitle}>RECUPERACIÓN DE DATOS</Text>
           <TouchableOpacity style={[styles.repairCard, { backgroundColor: colors.card, borderColor: colors.primary + "40" }]} onPress={handleRepairData} disabled={isRepairing}>
              <View style={[styles.repairIconBox, { backgroundColor: colors.primary + "15" }]}><RefreshCw size={24} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.repairTitle, { color: colors.text }]}>Reparar Montos en Cero</Text>
                <Text style={[styles.repairDesc, { color: colors.subtext }]}>Restaura saldos y cronogramas dañados.</Text>
              </View>
              {isRepairing ? <ActivityIndicator color={colors.primary} /> : <CheckCircle size={20} color={colors.primary} />}
           </TouchableOpacity>

           <View style={[styles.infoBox, { backgroundColor: colors.warning + "10", borderColor: colors.warning + "30" }]}>
             <AlertTriangle size={20} color={colors.warning} />
             <Text style={[styles.infoText, { color: colors.warning }]}>Esta acción solo restaura préstamos sin pagos registrados.</Text>
           </View>

           <View style={{ marginTop: 30 }}>
              <Text style={styles.sectionTitle}>COPIAS DE SEGURIDAD (JSON)</Text>
              <View style={styles.backupRow}>
                <TouchableOpacity style={[styles.backupBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={handleExportBackup}>
                  <FileDown size={20} color={colors.primary} />
                  <Text style={[styles.backupBtnText, { color: colors.text }]}>Exportar Copia</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.backupBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={handleImportBackup}>
                  <FileUp size={20} color="#8b5cf6" />
                  <Text style={[styles.backupBtnText, { color: colors.text }]}>Restaurar Copia</Text>
                </TouchableOpacity>
              </View>
           </View>

           <View style={{ marginTop: 30 }}>
              <Text style={styles.sectionTitle}>REPORTES Y HOJAS DE CÁLCULO</Text>
              <View style={styles.backupRow}>
                <TouchableOpacity 
                  style={[styles.excelBackupBtn, { backgroundColor: colors.card, borderColor: "#059669" + "40" }]}
                  onPress={handleExportExcel}
                >
                  <FileSpreadsheet size={24} color="#059669" />
                  <Text style={[styles.backupBtnText, { color: colors.text }]}>Exportar a EXCEL</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.excelBackupBtn, { backgroundColor: colors.card, borderColor: "#7c3aed" + "40" }]}
                  onPress={handleImportExcel}
                >
                  <FileUp size={24} color="#7c3aed" />
                  <Text style={[styles.backupBtnText, { color: colors.text }]}>Importar EXCEL</Text>
                </TouchableOpacity>
              </View>
           </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 15 },
  backBtn: { width: 40, height: 40, justifyContent: "center", alignItems: "center" },
  headerTitle: { fontSize: 20, fontWeight: "900", letterSpacing: -0.5 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  heroBox: { borderRadius: 24, padding: 24, marginBottom: 30, alignItems: "center" },
  heroIconBox: { width: 64, height: 64, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.2)", justifyContent: "center", alignItems: "center", marginBottom: 16 },
  heroTitle: { color: "white", fontSize: 22, fontWeight: "900", marginBottom: 4 },
  heroSub: { color: "rgba(255,255,255,0.9)", fontSize: 13, textAlign: "center", lineHeight: 18 },
  mainOptions: { gap: 16 },
  sectionTitle: { fontSize: 11, fontWeight: "900", color: "#6b7280", letterSpacing: 1, marginBottom: 8 },
  repairCard: { flexDirection: "row", alignItems: "center", padding: 20, borderRadius: 20, borderWidth: 1, gap: 16 },
  repairIconBox: { width: 48, height: 48, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  repairTitle: { fontSize: 16, fontWeight: "800", marginBottom: 2 },
  repairDesc: { fontSize: 13, lineHeight: 18 },
  infoBox: { flexDirection: "row", padding: 16, borderRadius: 16, borderWidth: 1, gap: 12, alignItems: "center" },
  infoText: { flex: 1, fontSize: 12, fontWeight: "600", lineHeight: 16 },
  simpleBtn: { height: 55, borderRadius: 16, justifyContent: "center", alignItems: "center", opacity: 0.5 },
  backupRow: { flexDirection: "row", gap: 12 },
  backupBtn: { flex: 1, height: 100, borderRadius: 24, borderWidth: 1, justifyContent: "center", alignItems: "center", gap: 10 },
  backupBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  excelBackupBtn: {
    flex: 1,
    height: 80,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    borderStyle: "dashed",
    marginTop: 12,
  }
});
