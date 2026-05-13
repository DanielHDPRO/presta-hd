package com.prestahd.pro.data.local.dao

import androidx.room.*
import com.prestahd.pro.data.local.entity.PaymentEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface PaymentDao {
    @Query("SELECT * FROM pagos WHERE ownerId = :ownerId")
    fun getPaymentsByOwner(ownerId: String): Flow<List<PaymentEntity>>

    @Query("SELECT * FROM pagos WHERE loanId = :loanId")
    fun getPaymentsByLoan(loanId: String): Flow<List<PaymentEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPayment(payment: PaymentEntity)

    @Delete
    suspend fun deletePayment(payment: PaymentEntity)
}
