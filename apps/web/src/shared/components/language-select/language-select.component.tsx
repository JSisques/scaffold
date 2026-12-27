import { buttonVariants, Select } from "@jsisques/ui-kit";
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
      <Select
        id={id}
        // The look of the theme button beside it, with room for the chevron.
        className={`${buttonVariants({ variant: "outline", size: "sm" })} w-auto pe-9`}
        value={i18n.resolvedLanguage}
        onChange={(event) => void i18n.changeLanguage(event.target.value)}
      >
        {/* Each language is named in itself, so these are not translated. */}
        <option value="en">English</option>
        <option value="es">Español</option>
      </Select>
    </>
  );
}
