import {
  FIELD_TYPES,
  GeneratorError,
  OPERATIONS,
  TRANSPORTS,
  WEB_CLIENTS,
  type IAnswers,
  type IField,
  type IModel,
  type WebClient,
} from "../model/model.ts";
import { toKebab, toName } from "../model/names.ts";
import type { IRepository } from "./repository.ts";

const RESERVED_WORDS = new Set(
  `arguments await break case catch class const continue debugger default
  delete do else enum eval export extends false finally for function if
  implements import in instanceof interface let new null package private
  protected public return static super switch this throw true try typeof
  undefined var void while with yield`.split(/\s+/),
);

/**
 * Names that clash with a type of the libraries or of GraphQL, or with a
 * variable of the templates.
 */
const RESERVED_ENTITIES = new Set([
  "app",
  "boolean",
  "date",
  "date-time",
  "expect",
  "float",
  "id",
  "int",
  "mapper",
  "mutation",
  "number",
  "object",
  "query",
  "recorded",
  "stored",
  "string",
  "subscription",
  "symbol",
]);

/** Names that the classes of the templates already use for their members. */
const RESERVED_PLURALS = new Set([
  "apply",
  "builders",
  "call",
  "clock",
  "command-bus",
  "fields",
  "filters",
  "mapper",
  "options",
  "pagination",
  "query-bus",
  "router",
  "sorts",
  "then",
  "variables",
]);

/** Fields of every entity, and members of the base classes of ddd-kit. */
const RESERVED_FIELDS = new Set([
  "id",
  "createdAt",
  "version",
  "build",
  "clearDomainEvents",
  "create",
  "delete",
  "domainEvents",
  "equals",
  "events",
  "messageKind",
  "peekDomainEvents",
  "prototype",
  "constructor",
  "record",
  "recordAfter",
  "requiredFields",
  "resultType",
  "setVersion",
  "toPrimitives",
  "update",
  "validate",
]);

/** Entities whose names in the web app are the ones of something that it has. */
const WEB_ENTITIES = new Set(["data", "dependencies", "http-client"]);

/** Contexts whose imports in `i18n.ts` are already there. */
const IMPORTED_TEXTS = ["shared", "kit"];

export const KEBAB_CASE = /^[a-z][a-z0-9]*(-[a-z][a-z0-9]*)*$/;
const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;
/** The limits of `integer` and of `varchar` in PostgreSQL. */
export const INT32_MIN = -2_147_483_648;
export const INT32_MAX = 2_147_483_647;
const MAX_STRING_LENGTH = 10_485_760;

/** What is wrong with a name of the context or the entity. */
export function nameProblem(
  name: string,
  what: "context" | "entity" | "plural",
  { contexts, entities, routes }: IRepository,
): string | undefined {
  if (!KEBAB_CASE.test(name)) return "write it in kebab-case";
  if (RESERVED_WORDS.has(name)) return "it is a reserved word";
  switch (what) {
    case "context":
      return contexts.includes(name) ? "the context already exists" : undefined;
    case "entity":
      if (RESERVED_ENTITIES.has(name)) return "the name is reserved";
      return entities.includes(name)
        ? "another context already has the entity"
        : undefined;
    case "plural":
      if (RESERVED_PLURALS.has(name) || RESERVED_ENTITIES.has(name)) {
        return "the name is reserved";
      }
      return routes.includes(name) ? "the route is already taken" : undefined;
  }
}

export function fieldProblem(field: IField): string | undefined {
  const { name, type, min, max } = field;
  if (!CAMEL_CASE.test(name)) return "write its name in camelCase";
  if (RESERVED_WORDS.has(name) || RESERVED_FIELDS.has(name)) {
    return "its name is reserved";
  }
  if (!FIELD_TYPES.includes(type)) return `unknown type "${type}"`;
  if (
    (type === "boolean" || type === "date") &&
    (min !== undefined || max !== undefined)
  ) {
    return `a ${type} has no limits`;
  }
  const limits = [min, max].filter((limit) => limit !== undefined);
  if (!limits.every(Number.isFinite)) return "a limit is not a number";
  if (type === "string") {
    if (!limits.every((limit) => Number.isInteger(limit) && limit >= 0)) {
      return "the length of a string is a whole number, 0 or more";
    }
    if (max === 0) return "max must be 1 or more";
    if (limits.some((limit) => limit > MAX_STRING_LENGTH)) {
      return `a length is ${MAX_STRING_LENGTH} at most`;
    }
  }
  if (
    type === "integer" &&
    !limits.every(
      (limit) =>
        Number.isInteger(limit) && limit >= INT32_MIN && limit <= INT32_MAX,
    )
  ) {
    return `an integer goes from ${INT32_MIN} to ${INT32_MAX}`;
  }
  if (min !== undefined && max !== undefined && min > max) {
    return "min is greater than max";
  }
  return undefined;
}

const repeated = (items: string[]) =>
  items.find((item, index) => items.indexOf(item) !== index);

function selection<T extends string>(
  what: string,
  chosen: string[],
  offered: readonly T[],
  all: readonly T[],
): T[] {
  for (const item of chosen) {
    if (!(all as readonly string[]).includes(item)) {
      throw new GeneratorError(
        `Unknown ${what} "${item}": choose from ${all.join(", ")}`,
      );
    }
    if (!(offered as readonly string[]).includes(item)) {
      throw new GeneratorError(
        `The ${what} "${item}" was removed from this repository`,
      );
    }
  }
  return all.filter((item) => chosen.includes(item));
}

/** Checks everything before any file changes. */
export function validate(answers: IAnswers, repository: IRepository): IModel {
  const names = {
    context: answers.context,
    entity: answers.entity,
    plural: answers.plural,
  };
  const { context, entity, plural } = names;
  const fail = (message: string) => {
    throw new GeneratorError(message);
  };
  for (const what of ["context", "entity", "plural"] as const) {
    const problem = nameProblem(names[what], what, repository);
    if (problem !== undefined)
      fail(`Wrong ${what} "${names[what]}": ${problem}`);
  }
  if (entity === plural) fail("The singular and the plural must be different");

  const { fields } = answers;
  if (fields.length === 0) fail("Give at least one field");
  const entityName = toName(entity);
  for (const field of fields) {
    const problem =
      field.name === entityName.camel || field.name === `${entityName.camel}Id`
        ? "its name is taken by the entity"
        : fieldProblem(field);
    if (problem !== undefined) fail(`Wrong field "${field.name}": ${problem}`);
  }
  const twice = repeated(fields.map(({ name }) => toKebab(name)));
  if (twice !== undefined) fail(`Duplicated field "${twice}"`);
  // The builder has a `withX` method for each field X.
  const clash = fields.find(({ name }) =>
    fields.some(
      (other) =>
        name ===
        `with${other.name.charAt(0).toUpperCase()}${other.name.slice(1)}`,
    ),
  );
  if (clash !== undefined) {
    fail(`Wrong field "${clash.name}": the builder has a method with its name`);
  }

  const operations = selection(
    "operation",
    answers.operations,
    OPERATIONS,
    OPERATIONS,
  );
  if (operations.length === 0) fail("Choose at least one operation");
  const transports = selection(
    "transport",
    answers.transports,
    repository.transports,
    TRANSPORTS,
  );

  const { web } = answers;
  if (web !== undefined) {
    if (!(WEB_CLIENTS as readonly string[]).includes(web)) {
      fail(
        `Unknown web client "${web}": choose from ${WEB_CLIENTS.join(", ")}`,
      );
    }
    if (repository.webClients.length === 0) {
      fail("The web app was removed from this repository");
    }
    if (!repository.webClients.includes(web as WebClient)) {
      fail(`The web client "${web}" was removed from this repository`);
    }
    if (!transports.includes(web as WebClient)) {
      fail(`The web client "${web}" needs that transport`);
    }
    if (!operations.includes("search")) {
      fail("The web app needs the search operation");
    }
    const texts = toName(context).camel;
    if ([...IMPORTED_TEXTS, ...repository.textKeys].includes(texts)) {
      fail(`Wrong context "${context}": the texts of the web app use its name`);
    }
    if (plural.startsWith("api")) {
      fail(
        `Wrong plural "${plural}": the proxy of the web app sends /${plural} to the api`,
      );
    }
    if (WEB_ENTITIES.has(entity)) {
      fail(`Wrong entity "${entity}": the web app already uses its name`);
    }
    if (fields.some(({ name }) => name === "root")) {
      fail('Wrong field "root": the form of the web app uses its name');
    }
  }

  return {
    context: toName(context),
    entity: entityName,
    plural: toName(plural),
    fields,
    operations,
    transports,
    ...(web !== undefined && { web: web as WebClient }),
  };
}
