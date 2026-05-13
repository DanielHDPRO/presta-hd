package com.prestahd.pro

import com.facebook.react.bridge.*
import com.prestahd.pro.data.local.AppDatabase
import com.prestahd.pro.data.local.entity.ClientEntity
import com.prestahd.pro.data.local.entity.LoanEntity
import com.prestahd.pro.data.local.entity.PaymentEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class DataBridgeModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    private val database = AppDatabase.getDatabase(reactContext)
    private val scope = CoroutineScope(Dispatchers.IO)

    override fun getName(): String = "DataBridge"

    @ReactMethod
    fun saveClient(clientMap: ReadableMap, promise: Promise) {
        scope.launch {
            try {
                val client = ClientEntity(
                    id = clientMap.getString("id") ?: "",
                    name = clientMap.getString("name") ?: "",
                    phone = clientMap.getString("phone") ?: "",
                    dni = clientMap.getString("dni") ?: "",
                    address = clientMap.getString("address") ?: "",
                    photoURL = clientMap.getString("photoURL"),
                    ownerId = clientMap.getString("ownerId") ?: "",
                    createdAt = clientMap.getString("createdAt") ?: "",
                    routeId = clientMap.getString("routeId") ?: "general"
                )
                database.clientDao().insertClient(client)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("SAVE_ERROR", e.message)
            }
        }
    }

    @ReactMethod
    fun saveLoan(loanMap: ReadableMap, promise: Promise) {
        scope.launch {
            try {
                val loan = LoanEntity(
                    id = loanMap.getString("id") ?: "",
                    clientId = loanMap.getString("clientId") ?: "",
                    amount = loanMap.getDouble("amount"),
                    interest = loanMap.getDouble("interest"),
                    installments = loanMap.getInt("installments"),
                    installmentAmount = loanMap.getDouble("installmentAmount"),
                    totalAmount = loanMap.getDouble("totalAmount"),
                    balance = loanMap.getDouble("balance"),
                    status = loanMap.getString("status") ?: "active",
                    startDate = loanMap.getString("startDate") ?: "",
                    endDate = loanMap.getString("endDate") ?: "",
                    frequency = loanMap.getString("frequency") ?: "diario",
                    ownerId = loanMap.getString("ownerId") ?: "",
                    createdAt = loanMap.getString("createdAt") ?: ""
                )
                database.loanDao().insertLoan(loan)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("SAVE_ERROR", e.message)
            }
        }
    }

    @ReactMethod
    fun savePayment(paymentMap: ReadableMap, promise: Promise) {
        scope.launch {
            try {
                val payment = PaymentEntity(
                    id = paymentMap.getString("id") ?: "",
                    loanId = paymentMap.getString("loanId") ?: "",
                    clientId = paymentMap.getString("clientId") ?: "",
                    amount = paymentMap.getDouble("amount"),
                    date = paymentMap.getString("date") ?: "",
                    method = paymentMap.getString("method") ?: "efectivo",
                    ownerId = paymentMap.getString("ownerId") ?: "",
                    createdAt = paymentMap.getString("createdAt") ?: ""
                )
                database.paymentDao().insertPayment(payment)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("SAVE_ERROR", e.message)
            }
        }
    }
}
