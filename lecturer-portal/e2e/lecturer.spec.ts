import { expect, test } from "@playwright/test";

test.describe("lecturer portal", () => {
  test("redirects unauthenticated visitors to sign-in", async ({ page }) => {
    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole("heading", { name: "Sign in to your portal" })).toBeVisible();
  });

  test("signs in, opens a session, shows the QR and closes it", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByLabel("University email").fill("lecturer@classcheck.demo");
    await page.getByLabel("Password").fill("ClassCheck#2026");
    await page.getByRole("button", { name: "Sign in to the portal" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: /Good to see you/ })).toBeVisible();
    await expect(page.getByText("Mobile Application Development")).toBeVisible();

    await page.getByRole("link", { name: "Start a session", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Set up today's attendance" })).toBeVisible();

    await page.getByRole("button", { name: "Create and open now" }).click();

    await expect(page).toHaveURL(/\/sessions\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: "Mobile Application Development" })).toBeVisible();
    await expect(page.getByText("Display to students")).toBeVisible();
    await expect(page.getByRole("img", { name: /QR code to check in/ })).toBeVisible();
    await expect(page.getByText("Ada Demo")).toBeVisible();
    await expect(page.getByText("Bola Demo")).toBeVisible();
    await expect(page.getByText("Updates every 15 seconds")).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Close session" }).click();

    await expect(page.getByText("Session closed", { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: /QR code to check in/ })).toHaveCount(0);
  });

  test("rejects a student account at the lecturer sign-in", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByLabel("University email").fill("student01@classcheck.demo");
    await page.getByLabel("Password").fill("Student#2026");
    await page.getByRole("button", { name: "Sign in to the portal" }).click();

    await expect(page.getByText("Could not sign in")).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in/);
  });
});
