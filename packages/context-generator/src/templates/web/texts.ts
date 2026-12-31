/** The texts of the context in each language. */
import type { IFile } from "../../model/model.ts";
import { formTexts } from "./form.ts";
import type { IWebContext } from "./context.ts";

type Texts = { [key: string]: string | Texts };

/** A text in each language. Only the fixed words are translated to Spanish. */
type Pair = [en: string, es: string];

const FORM_TEXTS: Record<string, Pair> = {
  integer: ["Write a whole number", "Escribe un número entero"],
  max: ["At most {{max}}", "Máximo {{max}}"],
  maxLength: ["At most {{max}} characters", "Máximo {{max}} caracteres"],
  min: ["At least {{min}}", "Mínimo {{min}}"],
  minLength: ["At least {{min}} characters", "Mínimo {{min}} caracteres"],
  no: ["No", "No"],
  notSet: ["Not set", "Sin indicar"],
  required: ["This field is required", "Este campo es obligatorio"],
  unreadable: [
    "This value is not complete or not valid",
    "Este valor está incompleto o no es válido",
  ],
  yes: ["Yes", "Sí"],
};

/** The keys in the order that `notes` has them. */
const sorted = (texts: Texts): Texts =>
  Object.fromEntries(
    Object.entries(texts)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => [
        key,
        typeof value === "string" ? value : sorted(value),
      ]),
  );

function texts(context: IWebContext, language: 0 | 1): Texts {
  const { entity, many, title, fields, has, search } = context;
  const { camel: e, pascal: E, words } = entity;
  const say = (pair: Pair) => pair[language];
  const each = (pairs: Record<string, Pair>): Texts =>
    Object.fromEntries(
      Object.entries(pairs).map(([key, pair]) => [key, say(pair)]),
    );
  // The names stay as the user wrote them.
  const labels = Object.fromEntries(
    fields.map(({ name, label }) => [name, label]),
  );
  const yesNo = fields.some(({ type }) => type === "boolean")
    ? each({ no: FORM_TEXTS["no"]!, yes: FORM_TEXTS["yes"]! })
    : {};
  const list: Texts = {
    ...yesNo,
    ...(has("update") || has("delete")
      ? each({ actions: ["Actions", "Acciones"] })
      : {}),
    columns: {
      ...labels,
      createdAt: say(["Created", "Fecha de creación"]),
    },
    ...each({
      empty: [`No ${many} found`, `No hay ${many}`],
      loading: [`Loading ${many}…`, `Cargando ${many}…`],
      table: [title, title],
      title: [title, title],
      updating: [`Updating ${many}…`, `Actualizando ${many}…`],
    }),
    ...(search
      ? each({
          filter: [
            `Filter by ${search.label.toLowerCase()}`,
            `Filtrar por ${search.label.toLowerCase()}`,
          ],
        })
      : {}),
    pages: each({
      name: [`Pages of ${many}`, `Páginas de ${many}`],
      next: ["Next", "Siguiente"],
      previous: ["Previous", "Anterior"],
      status: ["Page {{page}} of {{total}}", "Página {{page}} de {{total}}"],
    }),
  };
  const form = has("create") || has("update");
  return {
    [`${e}List`]: list,
    ...(form && {
      [`${e}Form`]: {
        ...each(
          Object.fromEntries(
            formTexts(context).map((key) => [key, FORM_TEXTS[key]!]),
          ),
        ),
        fields: labels,
      },
    }),
    ...(has("create") && {
      [`${e}Create`]: each({
        close: ["Close", "Cerrar"],
        // `Crear`, because `Nuevo` depends on the gender of the entity.
        open: [`New ${words}`, `Crear ${words}`],
        submit: ["Create", "Crear"],
      }),
    }),
    ...(has("update") && {
      [`${e}Update`]: each({
        close: ["Close", "Cerrar"],
        open: ["Edit", "Editar"],
        [`open${E}`]: ["Edit {{name}}", "Editar {{name}}"],
        submit: ["Save", "Guardar"],
        title: [`Edit ${words}`, `Editar ${words}`],
      }),
    }),
    ...(has("delete") && {
      [`${e}Delete`]: each({
        cancel: ["Cancel", "Cancelar"],
        description: [
          "“{{name}}” will be deleted. This cannot be undone.",
          "Se eliminará “{{name}}”. No se puede deshacer.",
        ],
        open: ["Delete", "Eliminar"],
        [`open${E}`]: ["Delete {{name}}", "Eliminar {{name}}"],
        submit: ["Delete", "Eliminar"],
        title: [`Delete ${words}`, `Eliminar ${words}`],
      }),
    }),
  };
}

export const textFiles = (context: IWebContext): IFile[] =>
  (["en", "es"] as const).map((language) => ({
    path: `${context.web}/i18n/${language}.json`,
    content: `${JSON.stringify(sorted(texts(context, language === "en" ? 0 : 1)), null, 2)}\n`,
  }));
