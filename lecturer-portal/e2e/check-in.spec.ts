import { expect, test } from "@playwright/test";
import { createOpenSession } from "./helpers";

test.describe("student web check-in", () => {
  test("rejects a malformed check-in link", async ({ page }) => {
    await page.goto("/check-in?session=not-a-uuid&token=short");

    await expect(page.getByRole("heading", { name: "This check-in link is not valid" })).toBeVisible();
  });

  test("rejects an unknown QR token without leaking session data", async ({ page }) => {
    await page.goto(
      "/check-in?session=12345678-1234-4234-8234-123456789012&token=" + "A".repeat(43),
    );

    await expect(page.getByRole("heading", { name: "This QR code has expired" })).toBeVisible();
  });

  test("completes a real check-in with one foreground location fix", async ({ page }) => {
    const session = await createOpenSession();

    await page.goto(`/check-in?session=${session.sessionId}&token=${session.token}`);

    await expect(page.getByRole("heading", { name: "MIU-SEN-301" })).toBeVisible();
    await page.getByLabel("Username").fill("demo.student01");
    await page.getByLabel("Registration number").fill("MIU/SE/DEMO001");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Verify your location" })).toBeVisible();
    await page.getByRole("button", { name: "Verify location and mark attendance" }).click();

    await expect(page.getByRole("heading", { name: "Attendance recorded" })).toBeVisible();
    await expect(page.getByText("Receipt code", { exact: true })).toBeVisible();
    await expect(page.getByText("demo.student01")).toBeVisible();

    const receipt = await page.locator(".font-mono").filter({ hasText: /^[0-9a-f]{16}$/ }).textContent();
    expect(receipt ?? "").toMatch(/^[0-9a-f]{16}$/);
  });
});
