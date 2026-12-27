import { Button } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { theme } from "@/core/theme/theme";

export function ThemeToggle() {
  const { t } = useTranslation();
  const current = useStore(theme.store, (state) => state.theme);

  return (
    <Button variant="outline" size="sm" onClick={theme.toggle}>
      {t(current === "dark" ? "themeToggle.light" : "themeToggle.dark")}
    </Button>
  );
}
