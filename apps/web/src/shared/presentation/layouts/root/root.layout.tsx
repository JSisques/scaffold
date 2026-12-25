import { ErrorBoundary } from "@jsisques/react-kit/errors";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router";
import { useDependencies } from "@/core/dependencies/dependencies";
import { ErrorMessage } from "@/shared/presentation/components/error-message/error-message.component";
import { LanguageSelect } from "@/shared/presentation/components/language-select/language-select.component";
import { ThemeToggle } from "@/shared/presentation/components/theme-toggle/theme-toggle.component";

export function RootLayout() {
  const { t } = useTranslation();
  const { logger } = useDependencies();
  const { reset } = useQueryErrorResetBoundary();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4">
      <header className="flex items-center gap-2 border-b pb-4">
        <Link to="/" className="mr-auto text-lg font-semibold">
          {t("app.name")}
        </Link>
        <LanguageSelect />
        <ThemeToggle />
      </header>
      <main>
        <ErrorBoundary
          logger={logger}
          onReset={reset}
          fallback={({ error, retry }) => (
            <ErrorMessage error={error} onRetry={retry} />
          )}
        >
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}
