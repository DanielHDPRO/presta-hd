package com.prestahd.pro.domain.calculator

import com.prestahd.pro.data.local.entity.LoanEntity
import com.prestahd.pro.data.local.entity.PaymentEntity
import java.text.SimpleDateFormat
import java.util.*

class LoanCalculator {
    companion object {
        private val dateFormat = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault())

        /**
         * Calcula el saldo actual de un préstamo basado en sus pagos.
         */
        fun calculateBalance(loan: LoanEntity, payments: List<PaymentEntity>): Double {
            val totalPaid = payments.filter { it.loanId == loan.id }.sumOf { it.amount }
            return Math.max(0.0, loan.totalAmount - totalPaid)
        }

        /**
         * Genera las cuotas esperadas (cronograma) para un préstamo.
         * Retorna una lista de mapas con fecha y monto.
         */
        fun generateSchedule(
            startDateStr: String,
            installments: Int,
            frequency: String,
            installmentAmount: Double
        ): List<Map<String, Any>> {
            val schedule = mutableListOf<Map<String, Any>>()
            val calendar = Calendar.getInstance()
            
            try {
                val startDate = dateFormat.parse(startDateStr) ?: Date()
                calendar.time = startDate
            } catch (e: Exception) {
                // Si la fecha es inválida, usa hoy
            }

            for (i in 1..installments) {
                // Avanzar según frecuencia
                when (frequency.lowercase()) {
                    "diario" -> calendar.add(Calendar.DAY_OF_YEAR, 1)
                    "semanal" -> calendar.add(Calendar.WEEK_OF_YEAR, 1)
                    "quincenal" -> calendar.add(Calendar.DAY_OF_YEAR, 15)
                    "mensual" -> calendar.add(Calendar.MONTH, 1)
                    else -> calendar.add(Calendar.DAY_OF_YEAR, 1)
                }

                // Saltar domingos
                if (calendar.get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY) {
                    calendar.add(Calendar.DAY_OF_YEAR, 1)
                }

                val dateStr = dateFormat.format(calendar.time)
                schedule.add(mapOf(
                    "date" to dateStr,
                    "amount" to installmentAmount,
                    "status" to "pending"
                ))
            }
            return schedule
        }

        /**
         * Agrega estadísticas financieras para el dashboard.
         */
        fun aggregateStats(
            loans: List<LoanEntity>,
            allPayments: List<PaymentEntity>,
            todayStr: String
        ): Map<String, Double> {
            var totalPortfolio = 0.0
            var collectedToday = 0.0
            var lentToday = 0.0

            for (loan in loans) {
                val loanPayments = allPayments.filter { it.loanId == loan.id }
                val balance = calculateBalance(loan, loanPayments)
                if (balance > 0) {
                    totalPortfolio += balance
                }
                
                if (loan.startDate == todayStr || loan.createdAt.startsWith(todayStr)) {
                    lentToday += loan.amount
                }
            }

            for (payment in allPayments) {
                if (payment.date == todayStr || payment.createdAt.startsWith(todayStr)) {
                    collectedToday += payment.amount
                }
            }

            return mapOf(
                "totalPortfolio" to totalPortfolio,
                "collectedToday" to collectedToday,
                "lentToday" to lentToday
            )
        }
    }
}
