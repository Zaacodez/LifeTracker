import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isAppLanguage,
  languageToDefaultLocale,
  normalizeLanguage,
  resolveAppLanguage,
} from "@/lib/i18n/config";
import { DICTIONARIES, getDictionary } from "@/lib/i18n/dictionaries";

describe("i18n config & language resolution", () => {
  it("normalizes supported locales to app language", () => {
    expect(normalizeLanguage("id")).toBe("id");
    expect(normalizeLanguage("id-ID")).toBe("id");
    expect(normalizeLanguage("ID_id")).toBe("id");
    expect(normalizeLanguage("en")).toBe("en");
    expect(normalizeLanguage("en-US")).toBe("en");
    expect(normalizeLanguage("de-DE")).toBe("en");
    expect(normalizeLanguage(null)).toBe("en");
    expect(normalizeLanguage(undefined)).toBe("en");
  });

  it("validates strict app language codes", () => {
    expect(isAppLanguage("en")).toBe(true);
    expect(isAppLanguage("id")).toBe(true);
    expect(isAppLanguage("id-ID")).toBe(false);
    expect(isAppLanguage("fr")).toBe(false);
    expect(isAppLanguage(undefined)).toBe(false);
  });

  it("resolves cookie preference before profile locale fallback", () => {
    expect(resolveAppLanguage("id", "en-US")).toBe("id");
    expect(resolveAppLanguage("en", "id-ID")).toBe("en");
    expect(resolveAppLanguage(undefined, "id-ID")).toBe("id");
    expect(resolveAppLanguage("invalid", "id-ID")).toBe("id");
    expect(resolveAppLanguage(undefined, "en-GB")).toBe("en");
    expect(resolveAppLanguage(undefined, null)).toBe("en");
  });

  it("maps app language to default profile locale while preserving non-Indonesian locales", () => {
    expect(languageToDefaultLocale("id", "en-US")).toBe("id-ID");
    expect(languageToDefaultLocale("en", "id-ID")).toBe("en-US");
    expect(languageToDefaultLocale("en", "en-GB")).toBe("en-GB");
    expect(languageToDefaultLocale("en", "de-DE")).toBe("de-DE");
    expect(languageToDefaultLocale("en", null)).toBe("en-US");
  });

  it("keeps English and Indonesian dictionaries aligned with non-empty strings", () => {
    const en = getDictionary("en");
    const id = getDictionary("id");
    expect(Object.keys(id).sort()).toEqual(Object.keys(en).sort());

    for (const section of Object.keys(en) as (keyof typeof en)[]) {
      expect(Object.keys(id[section]).sort()).toEqual(Object.keys(en[section]).sort());
      for (const value of Object.values(DICTIONARIES.en[section])) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
      for (const value of Object.values(DICTIONARIES.id[section])) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("README bilingual switchers and links", () => {
  const root = process.cwd();

  it("links README.md and README.id.md reciprocally at the top with valid local links", () => {
    const enReadme = fs.readFileSync(path.join(root, "README.md"), "utf8");
    const idReadme = fs.readFileSync(path.join(root, "README.id.md"), "utf8");

    expect(enReadme.slice(0, 250)).toContain('href="README.id.md"');
    expect(idReadme.slice(0, 250)).toContain('href="README.md"');

    for (const [name, content] of [
      ["README.md", enReadme],
      ["README.id.md", idReadme],
    ] as const) {
      const refs = [...content.matchAll(/(?:src="|href="|\]\()([^")]+)/g)]
        .map((m) => m[1]!)
        .filter((u) => !u.startsWith("http") && !u.startsWith("#"));

      for (const ref of refs) {
        expect(fs.existsSync(path.join(root, ref)), `Broken link in ${name}: ${ref}`).toBe(true);
      }
    }
  });
});
