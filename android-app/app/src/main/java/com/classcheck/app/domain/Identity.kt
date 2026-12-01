package com.classcheck.app.domain

data class IdentityErrors(
    val username: String? = null,
    val registrationNumber: String? = null,
) {
    val isValid: Boolean get() = username == null && registrationNumber == null
}

object IdentityValidator {
    private val USERNAME_ALLOWED = Regex("^[a-zA-Z0-9._-]+$")

    fun normalizeUsername(value: String): String = value.trim().lowercase()

    fun normalizeRegistration(value: String): String = value.trim().uppercase()

    fun validate(username: String, registrationNumber: String): IdentityErrors {
        val user = username.trim()
        val reg = registrationNumber.trim()

        val userError = when {
            user.isEmpty() -> "Enter your ClassCheck username."
            user.length !in 2..50 -> "Username must be between 2 and 50 characters."
            !USERNAME_ALLOWED.matches(user) -> "Use only letters, numbers, dots, underscores or hyphens."
            else -> null
        }

        val regError = when {
            reg.isEmpty() -> "Enter your registration number."
            reg.length !in 2..50 -> "Registration number must be between 2 and 50 characters."
            else -> null
        }

        return IdentityErrors(userError, regError)
    }

    fun maskRegistration(value: String): String {
        val trimmed = value.trim()
        if (trimmed.length <= 4) return "•".repeat(trimmed.length)
        val hidden = "•".repeat(minOf(8, trimmed.length - 4))
        return hidden + trimmed.takeLast(4)
    }
}
