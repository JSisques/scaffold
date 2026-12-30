import { Button } from "@jsisques/ui-kit";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useDependencies } from "@/core/dependencies/dependencies";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";

export interface ISessionGateProps {
  readonly children: ReactNode;
}

/** Shows the app only to a user who signed in. */
export function SessionGate({ children }: ISessionGateProps) {
  const { t } = useTranslation();
  const { session } = useDependencies();
  const status = useStore(session.store, (state) => state.status);
  const { error, retry } = useStore(session.failure);

  if (error !== undefined) {
    return <ErrorMessage error={error} onRetry={() => retry?.()} />;
  }
  if (status === "restoring") {
    return <p role="status">{t("session.restoring")}</p>;
  }
  if (status === "signed-out") {
    return (
      <Button className="self-start" onClick={() => void session.signIn()}>
        {t("session.signIn")}
      </Button>
    );
  }
  return children;
}
