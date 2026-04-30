
export type PaymentFrequency = "diario" | "semanal" | "quincenal" | "mensual";

export interface ScheduleItem {
  day: number;
  date: string;
  amount: number;
  status: "pending" | "paid" | "partial";
  paidAmount: number;
}

export class LoanService {
  /**
   * Generates a payment schedule based on start date, number of installments and frequency.
   */
  static generateSchedule(
    startDate: Date,
    installments: number,
    frequency: PaymentFrequency,
    installmentAmount: number
  ): ScheduleItem[] {
    const schedule: ScheduleItem[] = [];
    let currentDate = new Date(startDate);

    for (let i = 1; i <= installments; i++) {
      // Advance date based on frequency
      if (frequency === "diario") {
        currentDate.setDate(currentDate.getDate() + 1);
        // Optional: Skip Sundays
        if (currentDate.getDay() === 0) {
          currentDate.setDate(currentDate.getDate() + 1);
        }
      } else if (frequency === "semanal") {
        currentDate.setDate(currentDate.getDate() + 7);
      } else if (frequency === "quincenal") {
        currentDate.setDate(currentDate.getDate() + 15);
      } else if (frequency === "mensual") {
        currentDate.setMonth(currentDate.getMonth() + 1);
      }

      schedule.push({
        day: i,
        date: currentDate.toISOString().split("T")[0],
        amount: installmentAmount,
        status: "pending",
        paidAmount: 0,
      });
    }

    return schedule;
  }

  /**
   * Calculates the expected end date of a loan.
   */
  static calculateEndDate(
    startDate: Date,
    installments: number,
    frequency: PaymentFrequency
  ): string {
    const schedule = this.generateSchedule(startDate, installments, frequency, 0);
    if (schedule.length === 0) return startDate.toISOString().split("T")[0];
    return schedule[schedule.length - 1].date;
  }
}
