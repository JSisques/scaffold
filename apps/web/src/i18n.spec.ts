import i18n from "i18next";
import { describe, expect, it } from "vitest";
import "./i18n";

function keys(texts: object, prefix = ""): string[] {
  return Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "object"
      ? keys(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("i18n", () => {
  it("has the same keys in both languages", () => {
    const texts = (language: string) =>
      keys(i18n.getResourceBundle(language, "translation") as object).sort();

    expect(texts("es")).toEqual(texts("en"));
    expect(texts("en")).toContain("notes.noteList.title"); // setup:if notes
  });

  it("makes <html lang> follow the language", async () => {
    await i18n.changeLanguage("es-ES");

    expect(document.documentElement.lang).toBe("es");
  });

  it("falls back to English", async () => {
    await i18n.changeLanguage("fr");

    expect(i18n.resolvedLanguage).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
