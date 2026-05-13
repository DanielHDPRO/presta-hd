package com.prestahd.pro.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.prestahd.pro.data.local.dao.ClientDao
import com.prestahd.pro.data.local.dao.LoanDao
import com.prestahd.pro.data.local.dao.PaymentDao
import com.prestahd.pro.data.local.entity.ClientEntity
import com.prestahd.pro.data.local.entity.LoanEntity
import com.prestahd.pro.data.local.entity.PaymentEntity

@Database(
    entities = [ClientEntity::class, LoanEntity::class, PaymentEntity::class],
    version = 1,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun clientDao(): ClientDao
    abstract fun loanDao(): LoanDao
    abstract fun paymentDao(): PaymentDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getDatabase(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "prestahd_database"
                ).build()
                INSTANCE = instance
                instance
            }
        }
    }
}
