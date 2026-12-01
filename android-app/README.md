# ClassCheck Android app

Student app: Kotlin, Jetpack Compose, MVVM, coroutines/Flow, Room for confirmed receipts, DataStore for identity preferences, Retrofit/OkHttp for the backend, Google Code Scanner for QR, and Fused Location Provider for one foreground fix per check-in.

## Build configuration

- Package `com.classcheck.app`, versionName `1.0.0-demo`, versionCode 1
- minSdk 26, compileSdk/targetSdk 35
- AGP 8.13.2, Kotlin 2.3.21, KSP 2.3.14, Gradle 9.5.1, JDK 25
- Backend base URL in `app/build.gradle.kts`: default `http://10.0.2.2:55321` for the emulator host
- QR parser accepts only configured ClassCheck hosts; cleartext HTTP is limited to `localhost`, `127.0.0.1` and `10.0.2.2`

The build reads `classcheck.supabaseUrl` and `classcheck.checkInHosts` from a Gradle `-P` property, then `local.properties`, then an environment variable, then the emulator defaults. `-P` overrides `local.properties`.

For a physical phone in the public presentation setup, use the public HTTPS API tunnel and the public portal host:

```powershell
gradle :app:testDebugUnitTest :app:assembleDebug `
  -Pclasscheck.supabaseUrl=https://<api-tunnel> `
  -Pclasscheck.checkInHosts=localhost,127.0.0.1,10.0.2.2,<portal-tunnel>
```

`../scripts/start-presentation.ps1` runs this build automatically with the current tunnel hosts and copies the APK to `../lecturer-portal/public/ClassCheck-demo.apk`. The APK is tied to those two hosts, so rerunning the script requires downloading the newly built APK. The strict host allow-list is preserved; do not replace it with a `*.trycloudflare.com` wildcard.

The default `local.properties` values still target the emulator (`http://10.0.2.2:55321`). Do not commit real signing credentials or a generated APK.

## Build and test

```powershell
$env:JAVA_HOME = "C:\Program Files\Amazon Corretto\jdk25.0.4_10"
$env:ANDROID_HOME = "C:\path\to\android-sdk"
gradle :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
```

Outputs:

- APK: `app/build/outputs/apk/debug/app-debug.apk`
- Lint report: `app/build/reports/lint-results-debug.html`
- Unit test report: `app/build/reports/tests/testDebugUnitTest/index.html`

Verified results (23 Nov 2026): 23/23 unit tests pass, lint reports 0 errors and 21 non-blocking warnings, APK builds successfully at 12,550,422 bytes. Raw logs are in `../docs/test-evidence/`.

Verified online presentation build (27 Nov 2026): `:app:testDebugUnitTest :app:assembleDebug` succeeded with the tunnel API and portal host, APK 12,589,960 bytes, SHA-256 `F6A11A77FC8234F776BA87C11011C04191A61AFCFFB87A691948409DE2317FB8`. Evidence: `../docs/test-evidence/android-assemble-online-2026-11-27.log`.

## Permissions

Merged manifest: `INTERNET`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_NETWORK_STATE`, app-private dynamic receiver permission. No background location, no camera permission (Google Code Scanner delegates scanning to Play services).

## Device-only checks still outstanding

Camera scanning in normal/dim light, process death/recreation, TalkBack/keyboard navigation, real GPS accuracy and permission edge cases were not run because no physical device or emulator was available. See `../docs/TEST_EVIDENCE.md` (TC-22 to TC-24, TC-27).
