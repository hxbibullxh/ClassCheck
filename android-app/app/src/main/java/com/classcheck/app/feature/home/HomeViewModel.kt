package com.classcheck.app.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.data.local.ReceiptEntity
import com.classcheck.app.data.repository.IdentityStore
import com.classcheck.app.data.repository.ReceiptRepository
import com.classcheck.app.data.repository.StoredIdentity
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

data class HomeUiState(
    val identity: StoredIdentity = StoredIdentity(),
    val receipts: List<ReceiptEntity> = emptyList(),
)

class HomeViewModel(
    identityStore: IdentityStore,
    receiptRepository: ReceiptRepository,
) : ViewModel() {
    val state: StateFlow<HomeUiState> = combine(
        identityStore.identity,
        receiptRepository.receipts,
    ) { identity, receipts ->
        HomeUiState(identity = identity, receipts = receipts)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = HomeUiState(),
    )

    companion object {
        fun factory(app: ClassCheckApp) = viewModelFactory {
            initializer {
                HomeViewModel(app.container.identityStore, app.container.receiptRepository)
            }
        }
    }
}
