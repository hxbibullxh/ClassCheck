package com.classcheck.app.data.repository

import com.classcheck.app.data.local.ReceiptDao
import com.classcheck.app.data.local.ReceiptEntity
import kotlinx.coroutines.flow.Flow

class ReceiptRepository(private val dao: ReceiptDao) {
    val receipts: Flow<List<ReceiptEntity>> = dao.observeAll()

    suspend fun save(receipt: ReceiptEntity) = dao.upsert(receipt)

    suspend fun clear() = dao.clear()
}
