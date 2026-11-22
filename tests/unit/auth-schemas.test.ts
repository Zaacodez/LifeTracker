import { describe, expect, it } from "vitest";
import { loginSchema, onboardingSchema, signupSchema } from "@/modules/auth/schema";
import { profileSettingsSchema } from "@/modules/settings/schema";

describe("auth and profile Zod schemas", () => {
  it("validates signup password matching", () => {
    const bad = signupSchema.safeParse({
      fullName: "Alex",
      email: "alex@example.com",
      password: "Password123!",
      confirmPassword: "DifferentPassword!",
    });
    expect(bad.success).toBe(false);

    const good = signupSchema.safeParse({
      fullName: "Alex",
      email: "alex@example.com",
      password: "Password123!",
      confirmPassword: "Password123!",
    });
    expect(good.success).toBe(true);
  });

  it("rejects invalid login inputs", () => {
    expect(loginSchema.safeParse({ email: "not-an-email", password: "123" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "validpassword" }).success).toBe(
      true,
    );
  });

  it("validates onboarding timezone, currency, and optional starter balance", () => {
    const invalidTz = onboardingSchema.safeParse({
      fullName: "Alex",
      timezone: "Invalid/Zone",
      locale: "en-US",
      currency: "usd",
    });
    expect(invalidTz.success).toBe(false);

    const invalidMoney = onboardingSchema.safeParse({
      fullName: "Alex",
      timezone: "UTC",
      locale: "en-US",
      currency: "usd",
      starterAccountName: "Checking",
      starterAccountBalance: "100.999",
    });
    expect(invalidMoney.success).toBe(false);

    const valid = onboardingSchema.safeParse({
      fullName: "Alex",
      timezone: "Asia/Jakarta",
      locale: "en-US",
      currency: "idr",
      starterAccountName: "Checking",
      starterAccountBalance: "2500.00",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.currency).toBe("IDR");
    }
  });

  it("validates profile settings week start", () => {
    expect(
      profileSettingsSchema.safeParse({
        fullName: "Alex Morgan",
        timezone: "America/New_York",
        locale: "en-US",
        currency: "USD",
        weekStartsOn: 1,
      }).success,
    ).toBe(true);
  });
});
