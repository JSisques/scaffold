import { translateError } from "@jsisques/react-kit/i18n";
import { Alert, Button } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";

export interface IErrorMessageProps {
  readonly error: unknown;
  readonly onRetry: () => void;
}

export function ErrorMessage({ error, onRetry }: IErrorMessageProps) {
  const { t } = useTranslation();

  return (
    <Alert
      role="alert"
      variant="destructive"
      title={translateError(t, error)}
      action={
        <Button variant="outline" onClick={onRetry}>
          {t("errorMessage.retry")}
        </Button>
      }
    />
  );
}
