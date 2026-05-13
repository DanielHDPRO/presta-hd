package com.prestahd.pro.data.local.dao

import androidx.room.*
import com.prestahd.pro.data.local.entity.LoanEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface LoanDao {
    @Query("SELECT * FROM prestamos WHERE ownerId = :ownerId")
    fun getLoansByOwner(ownerId: String): Flow<List<LoanEntity>>

    @Query("SELECT * FROM prestamos WHERE id = :loanId")
    suspend fun getLoanById(loanId: String): LoanEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertLoan(loan: LoanEntity)

    @Delete
    suspend fun deleteLoan(loan: LoanEntity)
}
