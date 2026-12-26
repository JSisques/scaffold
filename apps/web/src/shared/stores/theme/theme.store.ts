import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface IThemeState {
  readonly theme: "light" | "dark";
  readonly toggleTheme: () => void;
}

// Nothing is saved until the user chooses, so until then the system decides.
export const useThemeStore = create<IThemeState>()(
  persist(
    (set) => ({
      theme: window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light",
      toggleTheme: () =>
        set(({ theme }) => ({ theme: theme === "dark" ? "light" : "dark" })),
    }),
    { name: "theme" },
  ),
);
