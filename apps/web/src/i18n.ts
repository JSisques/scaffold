import { en as kitEn, es as kitEs } from "@jsisques/react-kit/i18n";
import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import notesEn from "@/contexts/notes/i18n/en.json";
import notesEs from "@/contexts/notes/i18n/es.json";
import sharedEn from "@/shared/i18n/en.json";
import sharedEs from "@/shared/i18n/es.json";

// The texts of a context go under its name, so two contexts cannot collide.
const en = {
  ...sharedEn,
  notes: notesEn, // setup:if notes
};
const es = {
  ...sharedEs,
  notes: notesEs, // setup:if notes
};

i18n.on("languageChanged", () => {
  document.documentElement.lang = i18n.resolvedLanguage ?? "en";
});

// The resources are in the bundle, so the texts are ready before the first render.
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    initAsync: false,
    resources: {
      en: { translation: en, errors: { ...kitEn, ...sharedEn.errors } },
      es: { translation: es, errors: { ...kitEs, ...sharedEs.errors } },
    },
    supportedLngs: ["en", "es"],
    nonExplicitSupportedLngs: true,
    load: "languageOnly",
    fallbackLng: "en",
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
    },
    interpolation: { escapeValue: false },
  });
