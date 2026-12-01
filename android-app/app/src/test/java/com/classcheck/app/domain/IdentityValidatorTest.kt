package com.classcheck.app.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class IdentityValidatorTest {
    @Test
    fun `accepts a valid identity`() {
        val errors = IdentityValidator.validate("demo.student01", "MIU/SE/DEMO001")

        assertTrue(errors.isValid)
        assertNull(errors.username)
        assertNull(errors.registrationNumber)
    }

    @Test
    fun `rejects an empty identity`() {
        val errors = IdentityValidator.validate("  ", " ")

        assertFalse(errors.isValid)
        assertEquals("Enter your ClassCheck username.", errors.username)
        assertEquals("Enter your registration number.", errors.registrationNumber)
    }

    @Test
    fun `rejects short and long values`() {
        assertFalse(IdentityValidator.validate("a", "X").isValid)
        assertFalse(IdentityValidator.validate("a".repeat(51), "X".repeat(51)).isValid)
    }

    @Test
    fun `rejects unsupported username characters`() {
        val errors = IdentityValidator.validate("student 01", "MIU/SE/DEMO001")

        assertFalse(errors.isValid)
        assertEquals(
            "Use only letters, numbers, dots, underscores or hyphens.",
            errors.username,
        )
    }

    @Test
    fun `normalizes username and registration number`() {
        assertEquals("demo.student01", IdentityValidator.normalizeUsername("  Demo.Student01 "))
        assertEquals("MIU/SE/DEMO001", IdentityValidator.normalizeRegistration(" miu/se/demo001 "))
    }

    @Test
    fun `masks all but the last four characters`() {
        assertEquals("••••••••O001", IdentityValidator.maskRegistration("MIU/SE/DEMO001"))
        assertEquals("••••", IdentityValidator.maskRegistration("1234"))
        assertEquals("", IdentityValidator.maskRegistration("  "))
    }

    @Test
    fun `validation trims surrounding whitespace`() {
        assertTrue(IdentityValidator.validate(" demo.student01 ", " MIU/SE/DEMO001 ").isValid)
    }
}
