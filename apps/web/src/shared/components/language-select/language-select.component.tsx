import { useId } from "react";
import { useTranslation } from "react-i18next";

export function LanguageSelect() {
  const id = useId();
  const { t, i18n } = useTranslation();

  return (
    <>
      <label htmlFor={id} className="sr-only">
        {t("languageSelect.label")}
      </label>
      <select
        id={id}
        className="h-8 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={i18n.resolvedLanguage}
        onChange={(event) => void i18n.changeLanguage(event.target.value)}
      >
        {/* Each language is named in itself, so these are not translated. */}
        <option value="en">English</option>
        <option value="es">Español</option>
      </select>
    </>
  );
}
