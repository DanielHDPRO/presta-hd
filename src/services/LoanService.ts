
export type PaymentFrequency = "diario" | "semanal" | "quincenal" | "mensual";

export interface ScheduleItem {
  day: number;
  date: string;
  amount: number;
  status: "pending" | "paid" | "partial" | "overdue";
  paidAmount: number;
  paidAt?: string;
  paymentMethod?: string | null;
}

export class LoanService {
  /**
   * Generates a payment schedule based on start date, number of installments and frequency.
   * 
   * Starting offset logic (by frequency):
   *   - diario    → +1 day  (collect every day, starting tomorrow)
   *   - semanal   → +7 days (collect same weekday every week, starting next week)
   *   - quincenal → +15 days (collect every 15 days, starting 15 days from now)
   *   - mensual   → +1 month (collect same day every month, starting next month)
   */
  static generateSchedule(
    startDate: Date,
    installments: number,
    frequency: PaymentFrequency,
    installmentAmount: number,
    paidCount: number = 0,
    includeSundays: boolean = false
  ): ScheduleItem[] {
    const schedule: ScheduleItem[] = [];
    let currentDate = new Date(startDate);

    // ── FIRST PAYMENT OFFSET (depends on frequency) ──────────────────────────
    // Daily:      collect from the very next day
    // Weekly:     collect the same day-of-week starting NEXT WEEK (+7)
    // Biweekly:   collect exactly 15 days from the start date
    // Monthly:    collect the same date next month
    if (frequency === "diario") {
      currentDate.setDate(currentDate.getDate() + 1);
    } else if (frequency === "semanal") {
      currentDate.setDate(currentDate.getDate() + 7);
    } else if (frequency === "quincenal") {
      currentDate.setDate(currentDate.getDate() + 15);
    } else if (frequency === "mensual") {
      currentDate.setMonth(currentDate.getMonth() + 1);
    } else {
      // fallback
      currentDate.setDate(currentDate.getDate() + 1);
    }

    for (let i = 1; i <= installments; i++) {
      // Skip Sundays if NOT included
      if (!includeSundays) {
        while (currentDate.getDay() === 0) {
          currentDate.setDate(currentDate.getDate() + 1);
        }
      }

      const dateStr = currentDate.getFullYear() + '-' + 
        String(currentDate.getMonth() + 1).padStart(2, '0') + '-' + 
        String(currentDate.getDate()).padStart(2, '0');

      schedule.push({
        day: i,
        date: dateStr,
        amount: Number(installmentAmount) || 0,
        status: i <= paidCount ? "paid" : "pending",
        paidAmount: Number(i <= paidCount ? installmentAmount : 0) || 0,
        paidAt: i <= paidCount ? new Date().toISOString() : null,
        paymentMethod: i <= paidCount ? "yape" : null
      });

      // Advance date to NEXT installment date
      if (frequency === "diario") {
        currentDate.setDate(currentDate.getDate() + 1);
      } else if (frequency === "semanal") {
        currentDate.setDate(currentDate.getDate() + 7);
      } else if (frequency === "quincenal") {
        currentDate.setDate(currentDate.getDate() + 15);
      } else if (frequency === "mensual") {
        currentDate.setMonth(currentDate.getMonth() + 1);
      }
    }

    return schedule;
  }

  /**
   * Calculates the expected end date of a loan.
   */
  static calculateEndDate(
    startDate: Date,
    installments: number,
    frequency: PaymentFrequency,
    includeSundays: boolean = false
  ): string {
    const schedule = this.generateSchedule(startDate, installments, frequency, 0, 0, includeSundays);
    if (schedule.length === 0) return startDate.toISOString().split("T")[0];
    return schedule[schedule.length - 1].date;
  }

  static calculatePaidFromDate(startDate: Date, installments: number, frequency: PaymentFrequency, includeSundays: boolean = false): number {
    // Normalize to noon to avoid TZ issues
    const normalizedStart = new Date(startDate);
    normalizedStart.setHours(12, 0, 0, 0);
    
    const today = new Date();
    const todayStr = today.getFullYear() + '-' + 
      String(today.getMonth() + 1).padStart(2, '0') + '-' + 
      String(today.getDate()).padStart(2, '0');
    
    // Generate schedule starting from the normalized date
    const fullSchedule = this.generateSchedule(normalizedStart, installments, frequency, 0, 0, includeSundays);
    
    // Count how many installments are ON or BEFORE today
    return fullSchedule.filter(item => item.date <= todayStr).length;
  }

  /**
   * Standardizes the calculation of the installment amount.
   * Priority: stored amount > calculated from total and installments count.
   */
  static getRecommendedInstallmentAmount(loan: any): number {
    const totalAmount = Number(loan.totalAmount) || 0;
    const installments = Number(loan.installments) || 24;
    const scheduleLength = Array.isArray(loan.schedule) ? loan.schedule.length : installments;
    
    // Use stored installmentAmount if valid
    if (loan.installmentAmount && Number(loan.installmentAmount) > 0) {
      return Number(loan.installmentAmount);
    }
    
    // Fallback: Total / Schedule length (or installments)
    return totalAmount / (scheduleLength > 0 ? scheduleLength : 24);
  }

  /**
   * Calculates comprehensive statistics for a loan based on its schedule.
   * Centralizes balance, overdue days, and progress calculations.
   */
  static calculateLoanStats(loan: any) {
    const totalAmount = Number(loan.totalAmount) || 0;
    const disbursementDate = loan.startDate ? String(loan.startDate).split("T")[0] : null;

    // --- RECONSTRUCTION: ACCURATE FINANCIAL LOGIC ---
    // 1. DEDUPLICATE: Priorizamos el estado 'paid' si hay duplicados
    const dedupedMap = new Map();
    (loan.schedule || []).forEach((s: any) => {
      if (s.date) {
        const dateKey = String(s.date).trim();
        const existing = dedupedMap.get(dateKey);
        // Si ya hay un 'paid', no lo sobrescribimos con nada más.
        // Si lo que viene es 'paid', sobrescribimos lo que sea.
        if (!existing || s.status === "paid" || (existing.status !== "paid" && s.status === "overdue")) {
          dedupedMap.set(dateKey, s);
        }
      }
    });
    const schedule = Array.from(dedupedMap.values());

    // 2. COUNT BLUE BOXES (status === 'paid')
    // Excluimos el día del desembolso de los conteos de cuotas si está presente
    const paidItems = schedule.filter((s: any) => 
      s.status === "paid" && (disbursementDate ? String(s.date).trim() !== disbursementDate.trim() : true)
    );
    const paidCount = paidItems.length;

    // 3. COUNT RED BOXES (status === 'overdue')
    // IMPORTANTE: El día del desembolso NUNCA debe contar como atraso
    const overdueItems = schedule.filter((s: any) => 
      s.status === "overdue" && 
      s.date && 
      (disbursementDate ? String(s.date).trim() !== disbursementDate.trim() : true)
    );
    const overdueCount = overdueItems.length;

    // 4. FINANCIALS
    // Sumamos solo montos de cuotas con estado Pagado o Parcial
    const amountPaid = schedule.reduce((sum, s) => {
      // IMPORTANTE: Excluimos el día del desembolso del cálculo financiero para que no reste al saldo
      const isDisbursement = disbursementDate && String(s.date).trim() === disbursementDate.trim();
      if (!isDisbursement && (s.status === "paid" || s.status === "partial")) {
        return sum + (Number(s.paidAmount) || 0);
      }
      return sum;
    }, 0);
    const remainingBalance = Math.max(0, totalAmount - amountPaid);
    
    // 3. Overdue detection
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;
    
    let daysOverdue = 0;
    if (overdueCount > 0) {
      // Find the oldest red box for days calculation (Safety added for missing dates)
      const redItems = schedule
        .filter((s: any) => s.status === "overdue" && s.date)
        .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
        
      if (redItems.length > 0) {
        try {
          const oldestDate = new Date(String(redItems[0].date).trim() + "T00:00:00");
          const diffTime = now.getTime() - oldestDate.getTime();
          daysOverdue = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
        } catch (e) {
          console.warn("Invalid date in overdue calculation:", redItems[0].date);
        }
      }
    }
    
    // 4. Progress and summary
    const totalCount = schedule.length;
    const progress = totalCount > 0 ? (paidCount / totalCount) : 0;
    const pendingCount = schedule.filter(s => s.status === "pending" && s.date >= todayStr).length;

    return {
      remainingBalance,
      paidCount,
      overdueCount,
      pendingCount,
      daysOverdue,
      totalCount,
      progress,
      isPaid: remainingBalance <= 1, // Tolera pequeños errores de redondeo
      isOverdue: overdueCount > 0,
      amountPaid
    };
  }

  /**
   * Automatically allocates a payment amount across the loan schedule.
   * If targetDate is provided, it prioritizes paying that specific date first.
   */
  static applyPayment(loan: any, paymentAmount: number, targetDate?: string): ScheduleItem[] {
    let remainingAmount = paymentAmount;
    const schedule: any[] = loan.schedule || [];
    
    // 1. If targetDate is provided, find it and pay it first
    let finalSchedule = [...schedule];
    if (targetDate) {
      const targetIndex = finalSchedule.findIndex(item => item.date === targetDate);
      if (targetIndex !== -1 && finalSchedule[targetIndex].status !== "paid") {
        const item = finalSchedule[targetIndex];
        const installmentAmt = Number(item.amount) || 0;
        const alreadyPaid = Number(item.paidAmount) || 0;
        const needed = Math.max(0, installmentAmt - alreadyPaid);
        
        const toPay = Math.min(remainingAmount, needed);
        remainingAmount -= toPay;
        
        finalSchedule[targetIndex] = {
          ...item,
          status: (alreadyPaid + toPay) >= installmentAmt ? "paid" : "partial",
          paidAmount: alreadyPaid + toPay,
          paidAt: new Date().toISOString()
        };
      }
    }

    // 2. Allocate the REST to the oldest installments
    if (remainingAmount > 0) {
      finalSchedule = finalSchedule.sort((a, b) => a.date.localeCompare(b.date)).map(item => {
        if (remainingAmount <= 0) return item;
        if (item.status === "paid") return item;
        
        const installmentAmt = Number(item.amount) || 0;
        const alreadyPaid = Number(item.paidAmount) || 0;
        const needed = Math.max(0, installmentAmt - alreadyPaid);
        
        if (remainingAmount >= needed) {
          remainingAmount -= needed;
          return { 
            ...item, 
            status: "paid", 
            paidAmount: installmentAmt, 
            paidAt: new Date().toISOString() 
          };
        } else {
          const newPaid = alreadyPaid + remainingAmount;
          remainingAmount = 0;
          return { 
            ...item, 
            status: "partial", 
            paidAmount: newPaid 
          };
        }
      });
    }

    // Restore original day order
    return finalSchedule.sort((a, b) => a.day - b.day);
  }

  /**
   * Repairs ownership and basic metadata for all loans associated with the current user.
   * Handles cases where 'ownerId' might be missing or incorrect.
   */
  static async repairOwnership(targetUid: string, db: any, isCollector: boolean = false, collectorUid?: string): Promise<number> {
    if (!targetUid) return 0;
    let fixed = 0;
    
    // 1. Get ALL clients owned by this user
    let qClients = db.collection("clients").where("ownerId", "==", targetUid);
    if (isCollector && collectorUid) {
      qClients = qClients.where("createdBy", "==", collectorUid);
    }
    const clientsSnap = await qClients.get();
    const ownedClientIds = clientsSnap.docs.map((d: any) => d.id);
    
    if (ownedClientIds.length === 0) return 0;

    // 2. Nuclear scan: For each client, ensure their loans are linked to the owner
    // We do this in chunks to avoid Firestore limits
    const batch = db.batch();
    let batchSize = 0;

    // We search for loans that belong to these clients but have a different or missing ownerId
    for (const clientId of ownedClientIds) {
      const loansSnap = await db.collection("loans").where("clientId", "==", clientId).get();
      
      loansSnap.docs.forEach((doc: any) => {
        const data = doc.data();
        if (!data.ownerId || data.ownerId !== targetUid) {
          batch.update(doc.ref, { 
            ownerId: targetUid, 
            updatedAt: new Date().toISOString() 
          });
          fixed++;
          batchSize++;
        }
      });

      // Commit batches of 400 to stay under the 500 limit
      if (batchSize > 400) {
        await batch.commit();
        batchSize = 0;
      }
    }

    if (batchSize > 0) await batch.commit();
    return fixed;
  }

  /**
   * Repairs all loan data natively by recalculating balances from payment history.
   */
  static async repairAllData(loans: any[], payments: any[], db: any): Promise<number> {
    let repairCount = 0;
    const batch = db.batch();
    let batchSize = 0;
    
    for (const loan of loans) {
      const loanPayments = payments.filter(p => p.loanId === loan.id);
      const totalPaid = loanPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const totalAmount = Number(loan.totalAmount) || 0;
      const calculatedBalance = Math.max(0, totalAmount - totalPaid);
      const calculatedStatus = calculatedBalance <= 0 ? "paid" : "active";

      // If there's a discrepancy, add to batch
      if (Math.abs((Number(loan.balance) || 0) - calculatedBalance) > 0.01 || loan.status !== calculatedStatus) {
        const loanRef = db.collection("loans").doc(loan.id);
        batch.update(loanRef, {
          balance: calculatedBalance,
          status: calculatedStatus,
          updatedAt: new Date().toISOString()
        });
        repairCount++;
        batchSize++;

        // Firestore batches are limited to 500 writes
        if (batchSize === 450) {
           await batch.commit();
           batchSize = 0;
        }
      }
    }
    
    if (batchSize > 0) {
      await batch.commit();
    }

    return repairCount;
  }

  /**
   * Deletes a loan and all its associated payments to prevent database garbage.
   */
  static async deleteLoan(loanId: string, db: any): Promise<void> {
    const loanRef = db.collection("loans").doc(loanId);
    
    // 1. Find and delete associated payments
    const paymentSnap = await db.collection("payments").where("loanId", "==", loanId).get();
    const batch = db.batch();
    paymentSnap.docs.forEach((d: any) => batch.delete(d.ref));
    
    // 2. Delete the loan
    batch.delete(loanRef);
    
    await batch.commit();
  }

  /**
   * Deletes a client and all associated loans and payments.
   */
  static async deleteClient(clientId: string, ownerId: string, db: any): Promise<void> {
    const clientRef = db.collection("clients").doc(clientId);
    
    // 1. Delete associated loans
    const loanSnap = await db.collection("loans").where("clientId", "==", clientId).where("ownerId", "==", ownerId).get();
    
    // 2. Delete associated payments
    const paymentSnap = await db.collection("payments").where("clientId", "==", clientId).where("ownerId", "==", ownerId).get();
    
    const batch = db.batch();
    loanSnap.docs.forEach((d: any) => batch.delete(d.ref));
    paymentSnap.docs.forEach((d: any) => batch.delete(d.ref));
    batch.delete(clientRef);
    
    await batch.commit();
  }

  /**
   * Filters a list of loans to ensure only ONE active loan is shown per client.
   * Prioritizes the most recent loan (by startDate).
   */
  static getDeduplicatedLoans(loans: any[]): any[] {
    const winnerMap = new Map<string, any>();
    
    loans.forEach(loan => {
      const clientId = String(loan.clientId || "").trim();
      if (!clientId) return;

      const existing = winnerMap.get(clientId);
      const isNewer = !existing || (loan.startDate && (!existing.startDate || loan.startDate > existing.startDate));
      
      // Prioritize active over paid/cancelled
      const isActive = loan.status === "active";
      const existingIsActive = existing?.status === "active";

      if (!existing || (isActive && !existingIsActive) || (isActive === existingIsActive && isNewer)) {
        winnerMap.set(clientId, loan);
      }
    });

    return Array.from(winnerMap.values());
  }

  /**
   * Performs a server-side check for an existing active loan for a client.
   * Useful to prevent duplication during client edits.
   */
  static async findActiveLoanId(clientId: string, ownerId: string, db: any): Promise<string | null> {
    const snap = await db.collection("loans")
      .where("clientId", "==", clientId)
      .where("ownerId", "==", ownerId)
      .where("status", "==", "active")
      .get();
    
    if (snap.empty) return null;
    
    // If multiple found, return the latest one
    const docs = snap.docs.sort((a: any, b: any) => 
      String(b.data().startDate || "").localeCompare(String(a.data().startDate || ""))
    );
    
    return docs[0].id;
  }
}
