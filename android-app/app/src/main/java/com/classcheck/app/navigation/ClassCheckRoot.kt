package com.classcheck.app.navigation

import androidx.compose.runtime.Composable
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.classcheck.app.feature.checkin.CheckInScreen
import com.classcheck.app.feature.history.HistoryScreen
import com.classcheck.app.feature.home.HomeScreen
import com.classcheck.app.feature.identity.IdentityScreen
import com.classcheck.app.feature.privacy.PrivacyScreen
import com.classcheck.app.feature.scanner.ScanScreen

object Routes {
    const val HOME = "home"
    const val IDENTITY = "identity"
    const val SCAN = "scan"
    const val HISTORY = "history"
    const val PRIVACY = "privacy"
    const val SESSION = "session/{sessionId}/{token}"

    fun session(sessionId: String, token: String): String = "session/$sessionId/$token"
}

@Composable
fun ClassCheckRoot() {
    val navController = rememberNavController()

    NavHost(navController = navController, startDestination = Routes.HOME) {
        composable(Routes.HOME) {
            HomeScreen(
                onScan = { navController.navigate(Routes.SCAN) },
                onSetupIdentity = { navController.navigate(Routes.IDENTITY) },
                onHistory = { navController.navigate(Routes.HISTORY) },
                onPrivacy = { navController.navigate(Routes.PRIVACY) },
            )
        }

        composable(Routes.IDENTITY) {
            IdentityScreen(
                onBack = { navController.popBackStack() },
                onSaved = { navController.popBackStack() },
            )
        }

        composable(Routes.SCAN) {
            ScanScreen(
                onBack = { navController.popBackStack() },
                onLink = { link ->
                    navController.navigate(Routes.session(link.sessionId, link.token))
                },
                onSetupIdentity = { navController.navigate(Routes.IDENTITY) },
            )
        }

        composable(
            route = Routes.SESSION,
            arguments = listOf(
                navArgument("sessionId") { type = NavType.StringType },
                navArgument("token") { type = NavType.StringType },
            ),
        ) { entry ->
            val sessionId = entry.arguments?.getString("sessionId").orEmpty()
            val token = entry.arguments?.getString("token").orEmpty()
            CheckInScreen(
                sessionId = sessionId,
                token = token,
                onBack = { navController.popBackStack() },
                onDone = {
                    navController.navigate(Routes.HOME) {
                        popUpTo(Routes.HOME) { inclusive = true }
                    }
                },
                onSetupIdentity = { navController.navigate(Routes.IDENTITY) },
            )
        }

        composable(Routes.HISTORY) {
            HistoryScreen(
                onBack = { navController.popBackStack() },
                onScan = { navController.navigate(Routes.SCAN) },
            )
        }

        composable(Routes.PRIVACY) {
            PrivacyScreen(onBack = { navController.popBackStack() })
        }
    }
}
