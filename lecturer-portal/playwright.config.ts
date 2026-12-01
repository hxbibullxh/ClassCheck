import { execFileSync } from "node:child_process";
import { defineConfig } from "@playwright/test";

const baseURL = process.env.CLASSCHECK_E2E_BASE_URL ?? "http://127.0.0.1:3000";
const DEMO_CLASSROOM_ID = "88888888-8888-4888-8888-888888888888";

// The demo classroom can be moved for a presentation (for example to the
// campus where the demo is given). Read its current position so the browser
// check-in test uses a location inside the room instead of stale seed values.
function demoClassroomLocation(): { latitude: number; longitude: number } {
  const seed = { latitude: 6.0, longitude: 3.0 };
  try {
    const output = execFileSync(
      "docker",
      [
        "exec",
        "-e",
        "PGPASSWORD=postgres",
        "supabase_db_classcheck",
        "psql",
        "-U",
        "postgres",
        "-d",
        "postgres",
        "-t",
        "-A",
        "-F",
        ",",
        "-c",
        `select latitude, longitude from public.classrooms where id = '${DEMO_CLASSROOM_ID}'`,
      ],
      { encoding: "utf8", timeout: 10_000 },
    ).trim();
    const [latitude, longitude] = output.split(",").map(Number);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      return { latitude, longitude };
    }
  } catch {
    // Fall back to the seed position when the local database is unavailable.
  }
  return seed;
}

const classroom = demoClassroomLocation();

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    geolocation: { ...classroom, accuracy: 10 },
    permissions: ["geolocation"],
  },
  webServer: {
    command: "npm run start",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_CLASSCHECK_DEMO: "true",
      CLASSCHECK_QR_BASE_URL: `${baseURL}/check-in`,
    },
  },
});
