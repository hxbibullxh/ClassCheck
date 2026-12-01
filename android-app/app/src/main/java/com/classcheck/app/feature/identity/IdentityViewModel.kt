package com.classcheck.app.feature.identity

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.data.repository.IdentityStore
import com.classcheck.app.domain.IdentityErrors
import com.classcheck.app.domain.IdentityValidator
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class IdentityUiState(
    val loading: Boolean = true,
    val username: String = "",
    val registrationNumber: String = "",
    val errors: IdentityErrors = IdentityErrors(),
    val saving: Boolean = false,
    val saved: Boolean = false,
    val saveError: String? = null,
)

class IdentityViewModel(private val store: IdentityStore) : ViewModel() {
    private val _state = MutableStateFlow(IdentityUiState())
    val state: StateFlow<IdentityUiState> = _state.asStateFlow()

    init {
        viewModelScope.launch {
            val stored = store.identity.first()
            _state.update {
                it.copy(
                    loading = false,
                    username = stored.username,
                    registrationNumber = stored.registrationNumber,
                )
            }
        }
    }

    fun onUsername(value: String) {
        _state.update { it.copy(username = value, errors = it.errors.copy(username = null), saveError = null) }
    }

    fun onRegistrationNumber(value: String) {
        _state.update {
            it.copy(
                registrationNumber = value,
                errors = it.errors.copy(registrationNumber = null),
                saveError = null,
            )
        }
    }

    fun save() {
        val current = _state.value
        if (current.saving || current.saved) return

        val errors = IdentityValidator.validate(current.username, current.registrationNumber)
        if (!errors.isValid) {
            _state.update { it.copy(errors = errors) }
            return
        }

        viewModelScope.launch {
            _state.update { it.copy(saving = true, saveError = null) }
            try {
                store.save(
                    username = IdentityValidator.normalizeUsername(current.username),
                    registrationNumber = IdentityValidator.normalizeRegistration(current.registrationNumber),
                )
                _state.update { it.copy(saving = false, saved = true) }
            } catch (exception: Exception) {
                _state.update {
                    it.copy(
                        saving = false,
                        saveError = "Your details could not be saved on this device. Try again.",
                    )
                }
            }
        }
    }

    companion object {
        fun factory(app: ClassCheckApp) = viewModelFactory {
            initializer { IdentityViewModel(app.container.identityStore) }
        }
    }
}
