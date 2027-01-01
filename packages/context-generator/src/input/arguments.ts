import { parseArgs } from "node:util";
import {
  FIELD_TYPES,
  GeneratorError,
  OPERATIONS,
  type FieldType,
  type IAnswers,
  type IField,
} from "../model/model.ts";
import type { IRepository } from "./repository.ts";

/** Only with what the repository has. */
export const help = ({
  transports,
  webClients,
}: Pick<
  IRepository,
  "transports" | "webClients"
>): string => `Creates a bounded context in the api and, if asked, in the web app.

pnpm gen:context [arguments]

Any argument given skips its question. With --context, --entity, --plural,
--field and --operations there is no question.

  --context invoices      name of the context, its folder
  --entity invoice        name of the entity, in singular
  --plural invoices       name of the entity, in plural
  --field name:type       repeat it for each field. After the type:
                          :optional  :min=1  :max=120
                          Types: ${FIELD_TYPES.join(", ")}
  --operations a,b        ${OPERATIONS.join(", ")}
  --transports a,b        ${transports.join(", ") || "the api has none"}. Without it, none${
    webClients.length === 0
      ? ""
      : `
  --web client            ${webClients.join(", ")}: also the web app, with that
                          client, which has to be one of the transports`
  }
  --help

Names are kebab-case, fields camelCase. Example:

pnpm gen:context --context invoices --entity invoice --plural invoices \\
  --field title:string:min=1:max=120 --field dueAt:date:optional \\
  --operations create,search,update,delete
`;

const isFieldType = (text: string): text is FieldType =>
  (FIELD_TYPES as readonly string[]).includes(text);

/** `title:string:optional:min=1:max=120` */
export function parseField(text: string): IField {
  const [name = "", type = "", ...options] = text.split(":");
  const wrong = (reason: string) =>
    new GeneratorError(`Wrong field "${text}": ${reason}`);
  if (name === "" || type === "") throw wrong("write it as name:type");
  if (!isFieldType(type)) {
    throw wrong(`the type is one of ${FIELD_TYPES.join(", ")}`);
  }
  const field: IField = { name, type, optional: false };
  for (const option of options) {
    const [, limit, value] = /^(min|max)=(.+)$/.exec(option) ?? [];
    if (option === "optional" && !field.optional) {
      field.optional = true;
    } else if (limit === "min" || limit === "max") {
      if (field[limit] !== undefined) throw wrong(`${limit} is given twice`);
      if (!/^-?\d+(\.\d+)?$/.test(value!)) {
        throw wrong(`${limit} is not a number`);
      }
      field[limit] = Number(value);
    } else {
      throw wrong(`unknown option "${option}"`);
    }
  }
  return field;
}

/** `create, search` as a list; empty text gives an empty one. */
export const parseList = (text: string) =>
  text
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");

export interface IArguments extends Partial<IAnswers> {
  help: boolean;
}

/** Only what was given: the rest is asked. */
export function parseArguments(argv: string[]): IArguments {
  const read = () => {
    try {
      return parseArgs({
        args: argv,
        tokens: true,
        options: {
          context: { type: "string" },
          entity: { type: "string" },
          plural: { type: "string" },
          field: { type: "string", multiple: true },
          operations: { type: "string" },
          transports: { type: "string" },
          web: { type: "string" },
          help: { type: "boolean" },
        },
      });
    } catch (error) {
      throw new GeneratorError((error as Error).message);
    }
  };
  const { values, tokens } = read();
  // `parseArgs` keeps the last one and forgets the others.
  const given = new Set<string>();
  for (const token of tokens) {
    if (token.kind !== "option" || token.name === "field") continue;
    if (given.has(token.name)) {
      throw new GeneratorError(`Give --${token.name} only once`);
    }
    given.add(token.name);
  }
  const { field, operations, transports, help, ...names } = values;
  return {
    ...names,
    ...(field && { fields: field.map(parseField) }),
    ...(operations !== undefined && { operations: parseList(operations) }),
    ...(transports !== undefined && { transports: parseList(transports) }),
    help: help ?? false,
  };
}
