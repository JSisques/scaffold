import { ErrorBoundary } from "@jsisques/react-kit/errors";
import { Button } from "@jsisques/ui-kit";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router";
import { useStore } from "zustand";
import { useDependencies } from "@/core/dependencies/dependencies";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import { LanguageSelect } from "@/shared/components/language-select/language-select.component";
import { SessionGate } from "@/shared/components/session-gate/session-gate.component";
import { ThemeToggle } from "@/shared/components/theme-toggle/theme-toggle.component";

export function RootLayout() {
  const { t } = useTranslation();
  const { logger, session } = useDependencies();
  const status = useStore(session.store, (state) => state.status);
  const { reset } = useQueryErrorResetBoundary();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4">
      <header className="flex items-center gap-2 border-b pb-4">
        <Link to="/" className="mr-auto text-lg font-semibold">
          {t("app.name")}
        </Link>
        <LanguageSelect />
        <ThemeToggle />
        {status === "signed-in" && (
          <Button variant="outline" onClick={() => void session.signOut()}>
            {t("session.signOut")}
          </Button>
        )}
      </header>
      <main>
        <SessionGate>
          <ErrorBoundary
            logger={logger}
            onReset={reset}
            fallback={({ error, retry }) => (
              <ErrorMessage error={error} onRetry={retry} />
            )}
          >
            <Outlet />
          </ErrorBoundary>
        </SessionGate>
      </main>
    </div>
  );
}
