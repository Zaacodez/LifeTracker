import { expect, test } from "@playwright/test";

const DEMO_READY = process.env.E2E_DEMO_ENABLED === "true";

test.describe("Authenticated core module journeys (Demo Workspace)", () => {
  test.skip(!DEMO_READY, "Set E2E_DEMO_ENABLED=true with seeded Supabase to run live E2E flows");

  test("Demo sign-in navigates through Dashboard, Tasks, Finance, Habits, Goals, and Calendar", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Try Live Demo/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    for (const route of ["/tasks", "/calendar", "/finance", "/habits", "/goals", "/assistant", "/reports", "/settings"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
    }
  });
});
