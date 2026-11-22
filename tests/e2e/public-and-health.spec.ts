import { expect, test } from "@playwright/test";

test.describe("Public routes, healthcheck, and security headers", () => {
  test("health endpoint returns 200 ok with hardened security headers", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["content-security-policy"]).toContain("default-src 'self'");
  });

  test("landing page renders crisp light UI and redirects unauthenticated dashboard access", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /One platform to understand, organize, and improve your life/i,
      }),
    ).toBeVisible();

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});
