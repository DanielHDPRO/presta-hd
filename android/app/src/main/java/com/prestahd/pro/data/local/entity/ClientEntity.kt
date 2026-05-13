package com.prestahd.pro.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "clientes")
data class ClientEntity(
    @PrimaryKey val id: String,
    val name: String,
    val phone: String,
    val dni: String,
    val address: String,
    val photoURL: String?,
    val ownerId: String,
    val createdAt: String,
    val routeId: String
)
