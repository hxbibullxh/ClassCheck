package com.classcheck.app.domain

import java.net.URI

data class CheckInLink(val sessionId: String, val token: String)

/**
 * Strictly parses a ClassCheck check-in URL. The host must be on the configured
 * allow-list, the path must be exactly /check-in, and both parameters must match
 * the server's UUID/token shapes. Arbitrary URLs are never opened.
 */
class CheckInLinkParser(
    allowedHosts: Collection<String>,
    private val localHosts: Set<String> = setOf("localhost", "127.0.0.1", "10.0.2.2"),
) {
    private val hosts = allowedHosts.map { it.trim().lowercase() }.filter { it.isNotEmpty() }.toSet()

    fun parse(raw: String): CheckInLink? {
        val candidate = raw.trim()
        if (candidate.isEmpty() || candidate.length > 2000) return null

        val uri = runCatching { URI(candidate) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase() ?: return null
        val host = uri.host?.lowercase() ?: return null

        if (host !in hosts) return null
        if (scheme != "https" && !(scheme == "http" && (host in localHosts || isPrivateIpv4(host)))) {
            return null
        }
        if (uri.path != "/check-in") return null

        val params = parseQuery(uri.rawQuery ?: return null)
        val sessionId = params["session"] ?: return null
        val token = params["token"] ?: return null

        if (!SESSION_ID.matches(sessionId)) return null
        if (!QR_TOKEN.matches(token)) return null

        return CheckInLink(sessionId = sessionId, token = token)
    }

    private fun parseQuery(query: String): Map<String, String> {
        val result = mutableMapOf<String, String>()
        for (pair in query.split("&")) {
            if (pair.isEmpty()) continue
            val index = pair.indexOf('=')
            if (index <= 0) continue
            val key = decode(pair.substring(0, index))
            val value = decode(pair.substring(index + 1))
            if (key.isNotEmpty() && key !in result) result[key] = value
        }
        return result
    }

    private fun decode(value: String): String =
        runCatching { java.net.URLDecoder.decode(value, "UTF-8") }.getOrDefault("")

    /**
     * Cleartext HTTP is acceptable for a private LAN demo, but only when the
     * host is already on the explicit allow-list. Public hosts still require
     * HTTPS.
     */
    private fun isPrivateIpv4(host: String): Boolean {
        val parts = host.split(".")
        if (parts.size != 4) return false
        val octets = parts.map { it.toIntOrNull() ?: return false }
        if (octets.any { it !in 0..255 }) return false
        return octets[0] == 10 ||
            (octets[0] == 172 && octets[1] in 16..31) ||
            (octets[0] == 192 && octets[1] == 168)
    }

    companion object {
        val SESSION_ID: Regex =
            Regex("^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", RegexOption.IGNORE_CASE)
        val QR_TOKEN: Regex = Regex("^[A-Za-z0-9_-]{32,200}$")
    }
}
