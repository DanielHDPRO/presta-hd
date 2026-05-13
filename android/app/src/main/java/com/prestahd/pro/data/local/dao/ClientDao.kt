package com.prestahd.pro.data.local.dao

import androidx.room.*
import com.prestahd.pro.data.local.dto.ClientWithBalance
import com.prestahd.pro.data.local.entity.ClientEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface ClientDao {
    @Query("SELECT * FROM clientes")
    fun getAllClients(): Flow<List<ClientEntity>>

    @Query("""
        SELECT 
            c.*, 
            COALESCE((SELECT SUM(totalAmount) FROM prestamos WHERE clientId = c.id AND status != 'cancelled'), 0.0) as totalPrestado,
            COALESCE((SELECT SUM(amount) FROM pagos WHERE clientId = c.id), 0.0) as totalPagado,
            (COALESCE((SELECT SUM(totalAmount) FROM prestamos WHERE clientId = c.id AND status != 'cancelled'), 0.0) - 
             COALESCE((SELECT SUM(amount) FROM pagos WHERE clientId = c.id), 0.0)) as saldoActual
        FROM clientes c
    """)
    fun getClientsWithBalance(): Flow<List<ClientWithBalance>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertClient(client: ClientEntity)

    @Delete
    suspend fun deleteClient(client: ClientEntity)
}
