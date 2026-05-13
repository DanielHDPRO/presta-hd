package com.prestahd.pro.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "pagos")
data class PaymentEntity(
    @PrimaryKey val id: String,
    val loanId: String,
    val clientId: String,
    val amount: Double,
    val date: String,
    val method: String,
    val ownerId: String,
    val createdAt: String
)
