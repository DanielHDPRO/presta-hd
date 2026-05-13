package com.prestahd.pro.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "prestamos")
data class LoanEntity(
    @PrimaryKey val id: String,
    val clientId: String,
    val amount: Double,
    val interest: Double,
    val installments: Int,
    val installmentAmount: Double,
    val totalAmount: Double,
    val balance: Double,
    val status: String,
    val startDate: String,
    val endDate: String,
    val frequency: String,
    val ownerId: String,
    val createdAt: String
)
