import { expect, test, type Page } from "@playwright/test";
import { createOpenSession } from "./helpers";

async function enterIdentity(page: Page, sessionId: string, token: string) {
  await page.goto(`/check-in?session=${sessionId}&token=${token}`);
  await expect(page.getByRole("heading", { name: "MIU-SEN-301" })).toBeVisible();
  await page.getByLabel("Username").fill("demo.student01");
  await page.getByLabel("Registration number").fill("MIU/SE/DEMO001");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Verify your location" })).toBeVisible();
}

test.describe("check-in when location is blocked", () => {
  test.use({ permissions: [] });

  test("explains how to recover when location permission is denied", async ({ page }) => {
    const session = await createOpenSession();
    await enterIdentity(page, session.sessionId, session.token);

    await page.getByRole("button", { name: "Verify location and mark attendance" }).click();

    await expect(page.getByText("Location permission is required")).toBeVisible();
    await expect(page.getByText("Attendance recorded")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit my details" })).toBeVisible();
  });
});

test.describe("check-in when the network fails", () => {
  test("never shows a receipt when the check-in request cannot be sent", async ({ page }) => {
    const session = await createOpenSession();
    await enterIdentity(page, session.sessionId, session.token);

    await page.route("**/functions/v1/check-in", (route) => route.abort());
    await page.getByRole("button", { name: "Verify location and mark attendance" }).click();

    await expect(page.getByText("ClassCheck is unavailable")).toBeVisible();
    await expect(page.getByText("Attendance recorded")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
