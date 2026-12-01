package com.classcheck.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.classcheck.app.navigation.ClassCheckRoot
import com.classcheck.app.ui.theme.ClassCheckTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            ClassCheckTheme {
                ClassCheckRoot()
            }
        }
    }
}
