import { Button } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/shared/presentation/hooks/use-theme/use-theme.hook";

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();

  return (
    <Button variant="outline" size="sm" onClick={toggleTheme}>
      {t(theme === "dark" ? "themeToggle.light" : "themeToggle.dark")}
    </Button>
  );
}
