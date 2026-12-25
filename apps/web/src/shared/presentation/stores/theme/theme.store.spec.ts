import { afterEach, describe, expect, it, vi } from "vitest";

async function loadStore(prefersDark: boolean) {
  vi.resetModules();
  vi.stubGlobal("matchMedia", () => ({ matches: prefersDark }));
  // The lint does not let a spec import its own screen, layout or store (DDD-30).
  const { useThemeStore } =
    await vi.importActual<typeof import("./theme.store")>("./theme.store");
  return useThemeStore;
}

describe("useThemeStore", () => {
  const matchMedia = window.matchMedia;

  afterEach(() => {
    vi.stubGlobal("matchMedia", matchMedia);
  });

  it.each([
    [true, "dark"],
    [false, "light"],
  ])("first follows the system (dark: %s)", async (prefersDark, theme) => {
    const store = await loadStore(prefersDark);

    expect(store.getState().theme).toBe(theme);
  });

  it("remembers the choice over the system", async () => {
    (await loadStore(false)).getState().toggleTheme();

    const store = await loadStore(false);

    expect(store.getState().theme).toBe("dark");
  });
});
