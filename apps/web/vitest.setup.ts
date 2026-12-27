import "@/i18n";
import { cleanup } from "@testing-library/react";
import i18n from "i18next";
import { afterEach, vi } from "vitest";

// jsdom has no `matchMedia`.
vi.stubGlobal("matchMedia", (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
}));

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("en");
  localStorage.clear();
});
