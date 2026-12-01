package com.classcheck.app.data.local

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

/**
 * Local cache of server-confirmed receipts only. This is never a source of truth
 * for attendance and contains no location data.
 */
@Entity(tableName = "receipts")
data class ReceiptEntity(
    @PrimaryKey val attendanceId: String,
    val receiptCode: String,
    val courseCode: String,
    val checkedInAt: String,
    val distanceM: Double,
    val sessionId: String,
    val savedAt: Long,
)

@Dao
interface ReceiptDao {
    @Query("SELECT * FROM receipts ORDER BY checkedInAt DESC")
    fun observeAll(): Flow<List<ReceiptEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(receipt: ReceiptEntity)

    @Query("DELETE FROM receipts")
    suspend fun clear()
}

@Database(entities = [ReceiptEntity::class], version = 1, exportSchema = false)
abstract class ClassCheckDatabase : RoomDatabase() {
    abstract fun receiptDao(): ReceiptDao
}
