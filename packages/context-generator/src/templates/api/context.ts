/** What every template reads about the context to generate. */
import type {
  IField,
  IModel,
  Operation,
  Transport,
} from "../../model/model.ts";
import { aOrAn, toKebab, type IName } from "../../model/names.ts";
import type { IBody } from "../../output/imports.ts";
import { literal, sampleOf, type ISample, type Value } from "./samples.ts";

export interface IFieldContext extends IField {
  pascal: string;
  kebab: string;
  /** The class of its value object. */
  vo: string;
  /** Its type in primitives, in the body of a request and in a response. */
  ts: "string" | "number" | "boolean";
  sample: ISample;
}

export interface IContext {
  model: IModel;
  context: IName;
  entity: IName;
  plural: IName;
  /** `an invoice` */
  one: string;
  /** `invoice lines` */
  many: string;
  fields: IFieldContext[];
  /** The folder of the context, from the root of the repository. */
  dir: string;
  has: (operation: Operation) => boolean;
  uses: (transport: Transport) => boolean;
  /** Whether it has a write side: an aggregate and its repository. */
  commands: boolean;
  /** Whether it refuses an id without a row. */
  finds: boolean;
}

export function toContext(model: IModel): IContext {
  const { context, entity, plural, operations, transports } = model;
  const has = (operation: Operation) => operations.includes(operation);
  return {
    model,
    context,
    entity,
    plural,
    one: aOrAn(entity.words),
    many: plural.words,
    fields: model.fields.map((field) => {
      const pascal = field.name.charAt(0).toUpperCase() + field.name.slice(1);
      return {
        ...field,
        pascal,
        kebab: toKebab(field.name),
        vo: `${entity.pascal}${pascal}ValueObject`,
        ts:
          field.type === "integer" || field.type === "number"
            ? "number"
            : field.type === "boolean"
              ? "boolean"
              : "string",
        sample: sampleOf(field),
      };
    }),
    dir: `apps/api/src/contexts/${context.kebab}`,
    has,
    uses: (transport) => transports.includes(transport),
    commands: has("create") || has("update") || has("delete"),
    finds: has("update") || has("delete"),
  };
}

/** A file, with a path from the root of the repository. */
export const file = (
  path: string,
  body: string,
  types: string[] = [],
): IBody => ({ path, body, ...(types.length > 0 && { types }) });

/** A line for each item. */
export const lines = <T>(
  items: T[],
  line: (item: T, index: number) => string,
) => items.map(line).join("\n");

export const when = (condition: unknown, text: string) =>
  condition ? text : "";

export const ID = "01890a5d-ac96-774b-bcce-b302099a8057";
export const CREATED_AT = "2026-01-02T03:04:05.000Z";

/** `name: value,` for each field, with the value that `pick` gives. */
export const values = (
  fields: IFieldContext[],
  pick: (field: IFieldContext) => Value | null,
  /** How a date is written: as text, or as a `Date`. */
  dates: "text" | "date" = "text",
) =>
  lines(fields, (field) => {
    const value = pick(field);
    const code = literal(value);
    return field.type === "date" && dates === "date" && value !== null
      ? `  ${field.name}: new Date(${code}),`
      : `  ${field.name}: ${code},`;
  });

/** The first sample of a field. */
export const first = (field: IFieldContext) => field.sample.a;
/** The second one. */
export const second = (field: IFieldContext) => field.sample.b;
/** `null` where it can be. */
export const none = (field: IFieldContext) =>
  field.optional ? null : field.sample.a;

/** A new value object, from the code of its value. */
export const vo = (field: IFieldContext, code: string) =>
  `new ${field.vo}(${code})`;
