import { translateError } from "@jsisques/react-kit/i18n";
import { Button } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";

export interface IErrorMessageProps {
  readonly error: unknown;
  readonly onRetry: () => void;
}

export function ErrorMessage({ error, onRetry }: IErrorMessageProps) {
  const { t } = useTranslation();

  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p className="text-destructive">{translateError(t, error)}</p>
      <Button variant="outline" onClick={onRetry}>
        {t("errorMessage.retry")}
      </Button>
    </div>
  );
}
