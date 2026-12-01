package com.classcheck.app.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class CheckInLinkParserTest {
    private val parser = CheckInLinkParser(
        allowedHosts = listOf("checkin.classcheck.app", "localhost", "127.0.0.1", "10.0.2.2"),
    )

    private val session = "12345678-1234-4234-8234-123456789012"
    private val token = "A".repeat(43)

    @Test
    fun `parses a valid production link`() {
        val link = parser.parse("https://checkin.classcheck.app/check-in?session=$session&token=$token")

        assertNotNull(link)
        assertEquals(session, link?.sessionId)
        assertEquals(token, link?.token)
    }

    @Test
    fun `parses a valid localhost link`() {
        assertNotNull(
            parser.parse("http://localhost:3000/check-in?session=$session&token=$token"),
        )
    }

    @Test
    fun `parses a valid emulator loopback link`() {
        assertNotNull(parser.parse("http://10.0.2.2:3000/check-in?token=$token&session=$session"))
    }

    @Test
    fun `rejects cleartext links for non-local hosts`() {
        assertNull(
            parser.parse("http://checkin.classcheck.app/check-in?session=$session&token=$token"),
        )
    }

    @Test
    fun `parses a valid private LAN link over HTTP`() {
        val lanParser = CheckInLinkParser(
            allowedHosts = listOf(
                "checkin.classcheck.app",
                "localhost",
                "127.0.0.1",
                "10.0.2.2",
                "10.77.220.205",
            ),
        )

        assertNotNull(
            lanParser.parse("http://10.77.220.205:3000/check-in?session=$session&token=$token"),
        )
    }

    @Test
    fun `rejects a private LAN link when the host is not allow-listed`() {
        assertNull(
            parser.parse("http://10.77.220.205:3000/check-in?session=$session&token=$token"),
        )
    }

    @Test
    fun `rejects a host outside the allow-list`() {
        assertNull(
            parser.parse("https://evil.example/check-in?session=$session&token=$token"),
        )
    }

    @Test
    fun `rejects a lookalike host`() {
        assertNull(
            parser.parse("https://checkin.classcheck.app.evil.example/check-in?session=$session&token=$token"),
        )
    }

    @Test
    fun `rejects a wrong path`() {
        assertNull(
            parser.parse("https://checkin.classcheck.app/check-in/extra?session=$session&token=$token"),
        )
        assertNull(
            parser.parse("https://checkin.classcheck.app/attendance?session=$session&token=$token"),
        )
    }

    @Test
    fun `rejects a missing parameter`() {
        assertNull(parser.parse("https://checkin.classcheck.app/check-in?session=$session"))
        assertNull(parser.parse("https://checkin.classcheck.app/check-in?token=$token"))
        assertNull(parser.parse("https://checkin.classcheck.app/check-in"))
    }

    @Test
    fun `rejects malformed identifiers`() {
        assertNull(
            parser.parse("https://checkin.classcheck.app/check-in?session=not-a-uuid&token=$token"),
        )
        assertNull(
            parser.parse("https://checkin.classcheck.app/check-in?session=$session&token=short"),
        )
    }

    @Test
    fun `rejects unsupported schemes and malformed input`() {
        assertNull(parser.parse("ftp://checkin.classcheck.app/check-in?session=$session&token=$token"))
        assertNull(parser.parse("javascript:alert(1)"))
        assertNull(parser.parse(""))
        assertNull(parser.parse("https://checkin.classcheck.app/check-in?session=$session&token=${"A".repeat(2001)}"))
    }

    @Test
    fun `ignores duplicate parameters after the first value`() {
        val link = parser.parse(
            "https://checkin.classcheck.app/check-in?session=$session&token=$token&token=evil",
        )

        assertEquals(token, link?.token)
    }

    @Test
    fun `accepts uppercase host and mixed-case uuid`() {
        assertNotNull(
            parser.parse(
                "https://CHECKIN.CLASSCHECK.APP/check-in?session=${session.uppercase()}&token=$token",
            ),
        )
    }
}
