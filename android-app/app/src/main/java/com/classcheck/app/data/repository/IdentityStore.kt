package com.classcheck.app.data.repository

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

data class StoredIdentity(
    val username: String = "",
    val registrationNumber: String = "",
) {
    val isComplete: Boolean get() = username.isNotBlank() && registrationNumber.isNotBlank()
}

class IdentityStore(private val dataStore: DataStore<Preferences>) {
    val identity: Flow<StoredIdentity> = dataStore.data.map { prefs ->
        StoredIdentity(
            username = prefs[USERNAME] ?: "",
            registrationNumber = prefs[REGISTRATION] ?: "",
        )
    }

    suspend fun save(username: String, registrationNumber: String) {
        dataStore.edit { prefs ->
            prefs[USERNAME] = username
            prefs[REGISTRATION] = registrationNumber
        }
    }

    suspend fun clear() {
        dataStore.edit { prefs ->
            prefs.remove(USERNAME)
            prefs.remove(REGISTRATION)
        }
    }

    private companion object {
        val USERNAME = stringPreferencesKey("username")
        val REGISTRATION = stringPreferencesKey("registration_number")
    }
}
