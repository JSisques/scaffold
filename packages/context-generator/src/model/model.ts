import type { IName } from "./names.ts";

export const FIELD_TYPES = [
  "string",
  "integer",
  "number",
  "boolean",
  "date",
] as const;
export const OPERATIONS = ["create", "search", "update", "delete"] as const;
export const TRANSPORTS = ["rest", "graphql", "mcp", "trpc"] as const;
/** The clients that the hooks of the web app can use: a transport each. */
export const WEB_CLIENTS = ["rest", "trpc", "graphql"] as const;

export type FieldType = (typeof FIELD_TYPES)[number];
export type Operation = (typeof OPERATIONS)[number];
export type Transport = (typeof TRANSPORTS)[number];
export type WebClient = (typeof WEB_CLIENTS)[number];

export interface IField {
  /** camelCase, as in the code. */
  name: string;
  type: FieldType;
  /** `null` when it has no value. */
  optional: boolean;
  /** A length in a string, a value in an integer or a number. */
  min?: number;
  max?: number;
}

/** What was asked, before it is checked. */
export interface IAnswers {
  context: string;
  entity: string;
  plural: string;
  fields: IField[];
  operations: string[];
  transports: string[];
  web?: string;
}

/** The checked answers, which the templates read. */
export interface IModel {
  context: IName;
  entity: IName;
  plural: IName;
  fields: IField[];
  /** In the order of `OPERATIONS`. */
  operations: Operation[];
  /** In the order of `TRANSPORTS`. */
  transports: Transport[];
  web?: WebClient;
}

/** A new file, with a path from the root of the repository. */
export interface IFile {
  path: string;
  content: string;
}

/** A change in a file that exists. A missing file is skipped. */
export interface IEdit {
  path: string;
  /** Throws `GeneratorError` when it does not find its place. */
  apply: (content: string) => string;
}

export interface IGeneration {
  files: IFile[];
  edits: IEdit[];
}

/** A problem to tell the user: no stack needed. */
export class GeneratorError extends Error {}
