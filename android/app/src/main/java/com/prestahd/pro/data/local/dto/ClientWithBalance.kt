package com.prestahd.pro.data.local.dto

import androidx.room.Embedded
import com.prestahd.pro.data.local.entity.ClientEntity

data class ClientWithBalance(
    @Embedded val client: ClientEntity,
    val totalPrestado: Double,
    val totalPagado: Double,
    val saldoActual: Double
)
