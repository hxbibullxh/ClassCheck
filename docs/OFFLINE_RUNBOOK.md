# ClassCheck Offline / LAN Runbook

This is the presentation-day guide for running ClassCheck on the laptop and a phone over the same Wi-Fi, with **no Cloudflare tunnel and no internet dependency during the demo**.

The laptop is the server. The phone is the client. The QR code points at the laptop's private LAN address, and the Android app uses the phone's GPS for the geofence check.

> **Tested state:** the full LAN path was run on 1 December 2026. The portal, API, APK download, session preview and a server-side check-in all returned success. The Android APK was rebuilt with Gradle in `--offline` mode (`BUILD SUCCESSFUL`). The physical phone check-in was confirmed by the user on 30 November 2026 (database receipt at `07:36:43Z`).

---

## 1. What “offline” means here

| Phase | Internet needed? | Why |
|---|---|---|
| First-time setup (once) | **Yes** | Docker images, `node_modules`, Gradle caches, Android SDK packages and the Supabase CLI are downloaded once. |
| Every later demo | **No** | The portal is pre-built, the APK is pre-built, the database and functions run in local Docker containers, and the phone talks to the laptop over Wi-Fi. |
| Changing Wi-Fi networks | **No** | `start-local.ps1` detects the new LAN IP and rebuilds the portal/APK against it. Gradle runs in `--offline` mode. |

The only external service the demo touches at runtime is the local Supabase stack inside Docker. Nothing is sent to Supabase Cloud.

---

## 2. Prerequisites (already installed on this laptop)

- Windows 10/11 with PowerShell 5.1+
- Docker Desktop with the `classcheck` Supabase containers created at least once
- Node.js 20+ and `npm`
- JDK 21+ (`JAVA_HOME`)
- Android SDK (`ANDROID_HOME` or `.tools/.android-sdk`)
- Gradle 8.13+ (the runner prefers `.tools/gradle-9.5.1`)
- Supabase CLI cached by `npx` (the runner finds it automatically)
- Phone and laptop on the **same Wi-Fi network**
- Windows Location Services allowed (Settings → Privacy & security → Location)

The project deliberately keeps all of these out of git: `.env.local`, `android-app/local.properties`, `.run/`, APKs, Gradle caches and logs.

---

## 3. One-command startup

From the repository folder that contains `ClassCheck_AI_Build_Package`:

```powershell
powershell -ExecutionPolicy Bypass -File .\ClassCheck_AI_Build_Package\scripts\start-local.ps1
```

Optional flags:

| Flag | Use |
|---|---|
| `-ResetDatabase` | Wipe and reseed the local database for a clean demo. |
| `-SkipBuild` | Reuse the existing Next.js production build. Only safe if the LAN IP has not changed. |
| `-SkipApk` | Do not rebuild the APK. Only safe if the installed APK already targets this LAN IP. |
| `-SkipSession` | Start the stack without opening an attendance session. |
| `-Probe` | After opening a session, run a server-side check-in as `demo.student02` and print the result. |
| `-RefreshLocation` | Ignore `.run/classroom.json` and read Windows Location Services again. |
| `-Latitude` / `-Longitude` | Pin the classroom to known coordinates. |
| `-RadiusM` | Geofence radius, 10–1000 m (default `1000`). |
| `-MaxAccuracyM` | Maximum accepted phone accuracy, 5–250 m (default `250`). |
| `-AllowOnlineBuild` | Let Gradle use the network if the offline cache is incomplete. |

### What the script does

1. Starts Docker Desktop if needed and starts the local Supabase containers.
2. Keeps the existing database unless `-ResetDatabase` is passed.
3. Reads the laptop's Windows location (or reuses `.run/classroom.json`) and pins the demo classroom there.
4. Creates scoped Windows Firewall rules for TCP `3000` and `55321` on the current `/24`.
5. Writes the current LAN IP into the portal environment, the QR base URL and the Android host allow-list.
6. Builds the portal and starts `next start` on port `3000`.
7. Rebuilds the APK in offline mode and copies it to the portal as `/ClassCheck-demo.apk`.
8. Updates the classroom row, opens a fresh session, verifies the endpoints and writes `.run/CURRENT_DEMO.txt`.

The script prints the portal URL, lecturer login, register page, student link and APK URL. The same information is saved in `ClassCheck_AI_Build_Package/.run/CURRENT_DEMO.txt`.

---

## 4. Phone setup

1. Connect the phone to the **same Wi-Fi** as the laptop.
2. On the phone, open the APK link printed by the script, for example:

   ```text
   http://<LAN_IP>:3000/ClassCheck-demo.apk
   ```

3. Install it. If Chrome warns about an insecure download, choose **Download anyway**. If an older ClassCheck is installed, uninstall it first.
4. On the laptop, open the printed **register page**, sign in as:

   ```text
   lecturer@classcheck.demo
   ClassCheck#2026
   ```

5. Press **Refresh code** to issue a fresh QR. The old code is revoked immediately.
6. In the app, scan the QR, enter the student identity and allow **Location** / **Precise Location**:

   ```text
   demo.student01
   MIU/SE/DEMO001
   ```

7. Tap check-in. A successful result shows a server receipt and a distance in metres. The lecturer register updates every 15 seconds.

**QR lifetime is 5 minutes.** If the code expires, press **Refresh code** again.

---

## 5. Expected output

A healthy run ends with:

```text
Portal (local): 200
Portal (LAN): 200
APK download: 200
API (LAN): 200
Session preview: 200
```

With `-Probe` it also prints:

```text
Probe check-in: 201 RECORDED
```

The APK is copied to:

- `ClassCheck_AI_Build_Package/ClassCheck-1.0.0-demo-debug.apk`
- `ClassCheck_AI_Build_Package/lecturer-portal/public/ClassCheck-demo.apk`

The SHA-256 is printed and recorded in the run sheet.

---

## 6. Stopping and restarting

Stop the portal but leave Docker and the database running:

```powershell
powershell -ExecutionPolicy Bypass -File .\ClassCheck_AI_Build_Package\scripts\stop-local.ps1
```

Stop the portal and the ClassCheck Supabase containers (database volume preserved):

```powershell
powershell -ExecutionPolicy Bypass -File .\ClassCheck_AI_Build_Package\scripts\stop-local.ps1 -StopDocker
```

Restart with the same command from section 3. If the laptop is still on the same Wi-Fi and the portal build is current, this is enough:

```powershell
powershell -ExecutionPolicy Bypass -File .\ClassCheck_AI_Build_Package\scripts\start-local.ps1 -SkipBuild -SkipApk
```

---

## 7. Changing Wi-Fi or venue

The LAN IP can change after a reboot, a hotspot switch or a router change. When it does:

1. Run `start-local.ps1` **without** `-SkipBuild` or `-SkipApk`.
2. The script rewrites the portal environment, QR base, Android API host and cleartext allow-list.
3. Reinstall the newly built APK on the phone. An APK built for a previous IP will reject the new QR host.

This is expected and is the reason the APK download is served by the same startup script.

---

## 8. Location troubleshooting

The laptop has no GPS. Windows uses Wi-Fi positioning, which is accurate to roughly 200 m here. The classroom radius defaults to **1000 m** so that this is comfortably covered, while the phone must still report accuracy of **250 m or better**.

Read the laptop location manually:

```powershell
powershell -ExecutionPolicy Bypass -File .\ClassCheck_AI_Build_Package\scripts\locate-windows.ps1
```

Save it for the next startup:

```powershell
powershell -ExecutionPolicy Bypass -File .\ClassCheck_AI_Build_Package\scripts\locate-windows.ps1 -Save
```

If Windows Location Services cannot produce a fix, pin the classroom explicitly:

```powershell
powershell -ExecutionPolicy Bypass -File .\ClassCheck_AI_Build_Package\scripts\start-local.ps1 -Latitude <your-latitude> -Longitude <your-longitude>
```

Do **not** use the public-IP geolocation guess. On this connection it resolved to Kano, which is not where the laptop is.

On the phone, check that:

- Location is on and the app has **Precise** location permission;
- the phone is on the same Wi-Fi, not mobile data;
- the QR was issued in the last 5 minutes.

If the app says **outside the classroom area**, the phone's fix is farther than the radius. Move closer, wait for a better GPS fix, or increase `-RadiusM` (up to 1000 m) for the demo.

---

## 9. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Docker is not running` and it does not start | Docker Desktop is stopped or still booting | Open Docker Desktop, wait for **Engine running**, rerun the script. |
| `Local API is healthy` never appears | Supabase container crashed | `docker ps`; `docker start supabase_db_classcheck supabase_kong_classcheck supabase_edge_runtime_classcheck`; rerun. |
| `Edge functions are ready` never appears | Edge runtime needs a restart | `docker restart supabase_edge_runtime_classcheck`; rerun. |
| Phone gets `ERR_CONNECTION_REFUSED` | Wrong IP, different Wi-Fi, or firewall | Re-read the printed LAN IP; allow the Windows Firewall prompt; confirm both devices are on the same subnet. |
| Phone opens the portal but check-in fails | APK was built for an older IP | Rerun the full script and reinstall the new APK. |
| `Supabase CLI was not found` | `npx` cache was cleared | While online run `npx supabase --version` once, or set `SUPABASE_CLI_PATH`. |
| Portal build fails | `node_modules` missing or stale | While online run `npm ci` in `lecturer-portal`, then rerun. |
| Gradle build fails in offline mode | Gradle cache incomplete | Run once with `-AllowOnlineBuild`, then go back offline. |
| `Port 3000 is in use` | Another Next.js process | `stop-local.ps1`, then rerun. |
| QR says expired | 5-minute token lifetime | Press **Refresh code** on the register page. |
| Browser on the phone cannot check in | Chrome blocks geolocation on plain-HTTP LAN origins | Use the Android app, which uses native GPS. Browser geolocation works only on `localhost`/HTTPS. |

---

## 10. Security notes for the demo

- The QR token is random (32 bytes, 43-character base64url), hashed at rest and expires in 5 minutes.
- The raw token is never written to the database; only its SHA-256 hash is stored.
- The app requests **one foreground location fix** at check-in. There is no background location permission and no continuous tracking.
- Attendance rows store rounded distance, accuracy and capture time — **not** latitude/longitude.
- The server decides attendance. The client cannot send `present`, distance or radius values.
- The APK download and portal are reachable only on the local subnet; the demo does not expose a public tunnel.
- Never commit `.env.local`, `local.properties`, `.run/`, QR tokens, APKs or logs that contain live tokens.

---

## 11. Pre-demo checklist

- [ ] Laptop charged and Docker Desktop running.
- [ ] Phone and laptop on the same Wi-Fi.
- [ ] `start-local.ps1` completes with all five `200` checks.
- [ ] APK installed **after** the latest startup run.
- [ ] Lecturer can sign in and see the dashboard.
- [ ] **Refresh code** produces a QR and the app can scan it.
- [ ] Test check-in succeeds as `demo.student01`.
- [ ] Register shows the student and receipt.
- [ ] Negative test ready: expired QR or `demo.student03` (not enrolled).
- [ ] Internet disconnected once to prove the demo still works.
