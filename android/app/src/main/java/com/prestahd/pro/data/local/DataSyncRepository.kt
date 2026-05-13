package com.prestahd.pro.data.local

import com.google.firebase.firestore.FirebaseFirestore
import com.prestahd.pro.data.local.dao.ClientDao
import com.prestahd.pro.data.local.dao.LoanDao
import com.prestahd.pro.data.local.dao.PaymentDao
import com.prestahd.pro.data.local.entity.ClientEntity
import com.prestahd.pro.data.local.entity.LoanEntity
import com.prestahd.pro.data.local.entity.PaymentEntity
import kotlinx.coroutines.tasks.await

class DataSyncRepository(
    private val db: FirebaseFirestore,
    private val clientDao: ClientDao,
    private val loanDao: LoanDao,
    private val paymentDao: PaymentDao
) {
    suspend fun syncFromFirestore(ownerId: String) {
        try {
            // 1. Sync Clients
            val clientSnap = db.collection("clients")
                .whereEqualTo("ownerId", ownerId)
                .get()
                .await()
            
            for (doc in clientSnap.documents) {
                val client = ClientEntity(
                    id = doc.id,
                    name = doc.getString("name") ?: "",
                    phone = doc.getString("phone") ?: "",
                    dni = doc.getString("dni") ?: "",
                    address = doc.getString("address") ?: "",
                    photoURL = doc.getString("photoURL"),
                    ownerId = ownerId,
                    createdAt = doc.getString("createdAt") ?: "",
                    routeId = doc.getString("routeId") ?: "general"
                )
                clientDao.insertClient(client)
            }

            // 2. Sync Loans
            val loanSnap = db.collection("loans")
                .whereEqualTo("ownerId", ownerId)
                .get()
                .await()

            for (doc in loanSnap.documents) {
                val loan = LoanEntity(
                    id = doc.id,
                    clientId = doc.getString("clientId") ?: "",
                    amount = doc.getDouble("amount") ?: 0.0,
                    interest = doc.getDouble("interest") ?: 20.0,
                    installments = doc.getLong("installments")?.toInt() ?: 24,
                    installmentAmount = doc.getDouble("installmentAmount") ?: 0.0,
                    totalAmount = doc.getDouble("totalAmount") ?: 0.0,
                    balance = doc.getDouble("balance") ?: 0.0,
                    status = doc.getString("status") ?: "active",
                    startDate = doc.getString("startDate") ?: "",
                    endDate = doc.getString("endDate") ?: "",
                    frequency = doc.getString("frequency") ?: "diario",
                    ownerId = ownerId,
                    createdAt = doc.getString("createdAt") ?: ""
                )
                loanDao.insertLoan(loan)
            }

            // 3. Sync Payments
            val paymentSnap = db.collection("payments")
                .whereEqualTo("ownerId", ownerId)
                .get()
                .await()

            for (doc in paymentSnap.documents) {
                val payment = PaymentEntity(
                    id = doc.id,
                    loanId = doc.getString("loanId") ?: "",
                    clientId = doc.getString("clientId") ?: "",
                    amount = doc.getDouble("amount") ?: 0.0,
                    date = doc.getString("date") ?: "",
                    method = doc.getString("method") ?: "efectivo",
                    ownerId = ownerId,
                    createdAt = doc.getString("createdAt") ?: ""
                )
                paymentDao.insertPayment(payment)
            }
            
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
