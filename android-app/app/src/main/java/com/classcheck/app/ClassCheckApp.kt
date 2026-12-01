package com.classcheck.app

import android.app.Application
import android.content.Context
import androidx.datastore.preferences.preferencesDataStore
import androidx.room.Room
import com.classcheck.app.data.local.ClassCheckDatabase
import com.classcheck.app.data.remote.NetworkModule
import com.classcheck.app.data.repository.AttendanceRepository
import com.classcheck.app.data.repository.IdentityStore
import com.classcheck.app.data.repository.ReceiptRepository
import com.classcheck.app.domain.CheckInLinkParser

private val Context.identityDataStore by preferencesDataStore(name = "classcheck_identity")

class AppContainer(context: Context) {
    private val database: ClassCheckDatabase = Room.databaseBuilder(
        context,
        ClassCheckDatabase::class.java,
        "classcheck.db",
    ).build()

    private val api = NetworkModule.createApi(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_ANON_KEY)

    val attendanceRepository = AttendanceRepository(api)
    val receiptRepository = ReceiptRepository(database.receiptDao())
    val identityStore = IdentityStore(context.identityDataStore)
    val linkParser = CheckInLinkParser(BuildConfig.CHECKIN_HOSTS.split(","))
}

class ClassCheckApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
