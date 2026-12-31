/** What every template of the web app reads about the context to generate. */
import type { IModel, WebClient } from "../../model/model.ts";
import { toKebab } from "../../model/names.ts";
import { filterable } from "../api/application.ts";
import {
  toContext,
  type IContext,
  type IFieldContext,
} from "../api/context.ts";
import { literal, type Value } from "../api/samples.ts";

/** How the form writes a field. */
export type Control =
  "text" | "textarea" | "number" | "checkbox" | "select" | "datetime";

export interface IWebField extends IFieldContext {
  /** `Due at` */
  label: string;
  /** `DUE_AT`, the start of the names of its limits. */
  constant: string;
  control: Control;
  /** Whether the list sorts on it. */
  sortable: boolean;
  /** Two values that the tests use. */
  a: Value;
  b: Value;
}

export interface IWebContext extends Omit<IContext, "fields"> {
  client: WebClient;
  fields: IWebField[];
  /** `Invoice lines` */
  title: string;
  /** The folder of the web app context, from the root of the repository. */
  web: string;
  /** The text that names a record, if a field has one. */
  name?: IWebField;
  /** The field that the search box filters. */
  search?: IWebField;
  /** The prop that gives a record to a dialog. */
  prop: string;
  /** The key of a text of this context: `billing.invoiceList.title`. */
  textKey: (path: string) => string;
}

export const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** Names that the code of the web app or its specs already has. */
const TAKEN_PROPS = new Set(
  `act action answer api app asked button call caught cell changes children
  client closed column columns command control create created criteria data
  dates default deleted dependencies describe detail dialog document element
  empty error errors event expect extensions fetch field fields filter filters
  find form graphql header http id index input invalidate invalidates isPending
  issue it item items key label labels language list listed loading message meta
  method mutate name next number object onDeleted onDone onError open operator
  options page pagination parameters path pending pointer previous problem query
  record ref refetch remove render request response result role row save screen
  search selector send session signal size sorts span status store submit t table
  target test text texts title total trigger trpc update updated url user value
  values variables vi waitFor write`.split(/\s+/),
);

/** The longest text that an `Input` takes: a longer one is a `Textarea`. */
const INPUT_MAX_LENGTH = 255;

function controlOf({ type, max, optional }: IFieldContext): Control {
  switch (type) {
    case "string":
      return max === undefined || max > INPUT_MAX_LENGTH ? "textarea" : "text";
    case "integer":
    case "number":
      return "number";
    case "boolean":
      return optional ? "select" : "checkbox";
    case "date":
      return "datetime";
  }
}

/** A text of its own for each field, so a test can tell them apart. */
function textOf({ min, max }: IFieldContext, code: number): string {
  const length = Math.min(Math.max(3, min ?? 0), max ?? Infinity);
  return String.fromCharCode(code).repeat(length);
}

export function toWebContext(model: IModel, client: WebClient): IWebContext {
  const context = toContext(model);
  const { entity, plural } = context;
  const sorted = new Set(filterable(context).map(({ name }) => name));
  const fields = context.fields.map((field, index): IWebField => {
    const string = field.type === "string";
    return {
      ...field,
      label: capitalize(field.kebab.replaceAll("-", " ")),
      constant: toKebab(field.name).replaceAll("-", "_").toUpperCase(),
      control: controlOf(field),
      sortable: sorted.has(field.name),
      a: string ? textOf(field, 97 + (index % 13)) : field.sample.a,
      b: string ? textOf(field, 110 + (index % 13)) : field.sample.b,
    };
  });
  const search = fields.find(
    ({ type, sortable }) => type === "string" && sortable,
  );
  const name = search ?? fields.find(({ type }) => type === "string");
  return {
    ...context,
    client,
    fields,
    title: capitalize(plural.words),
    web: `apps/web/src/contexts/${context.context.kebab}`,
    ...(name && { name }),
    ...(search && { search }),
    prop: TAKEN_PROPS.has(entity.camel) ? "item" : entity.camel,
    textKey: (path) => `${context.context.camel}.${entity.camel}${path}`,
  };
}

/** The values that a `datetime-local` control gets in the tests. */
export const LOCAL_A = "2026-03-04T05:06";
export const LOCAL_B = "2026-04-05T06:07";

/** The type of a field as the form and the table get it. */
export const dataType = (field: IWebField) =>
  `${field.ts}${field.optional ? " | null" : ""}`;

/** What a test writes in the control of a field. */
export function typed(field: IWebField, which: "a" | "b"): string {
  if (field.control === "datetime") {
    return literal(which === "a" ? LOCAL_A : LOCAL_B);
  }
  if (field.control === "textarea" || field.control === "text") {
    return literal(field[which]);
  }
  return JSON.stringify(String(field[which]));
}

/** What the form sends for what a test wrote. */
export const sent = (field: IWebField, which: "a" | "b") =>
  field.control === "datetime"
    ? `new Date(${typed(field, which)}).toISOString()`
    : literal(field[which]);

/** The first field whose two values differ. */
export const changeable = (fields: IWebField[]) =>
  fields.find((field) => field.control === "datetime" || field.a !== field.b);

/** `name: value,` of each field of a record. */
export const record = (
  fields: IWebField[],
  pick: (field: IWebField) => string = (field) => literal(field.a),
) => fields.map((field) => `  ${field.name}: ${pick(field)},`).join("\n");

/** The code of a test that writes a field in its control. */
export function fill(field: IWebField, which: "a" | "b"): string {
  const label = JSON.stringify(field.label);
  // A click turns a checkbox over: from empty to `a`, and from `a` to `b`.
  return field.control === "checkbox"
    ? `fireEvent.click(control(${label}));`
    : `write(${label}, ${typed(field, which)});`;
}

/** The helpers of a spec of a form, only the ones that its code calls. */
export function controlHelpers(code: string): string {
  const helpers = [
    ...(/\b(control|write)\(/.test(code)
      ? [
          `const control = (label: string) =>
  screen.getByLabelText<HTMLInputElement>(label, {
    selector: "input, select, textarea",
  });`,
        ]
      : []),
    ...(/\bwrite\(/.test(code)
      ? [
          `const write = (label: string, value: string) =>
  fireEvent.change(control(label), { target: { value } });`,
        ]
      : []),
  ];
  return helpers.length === 0 ? "" : `${helpers.join("\n")}\n\n`;
}
