import { checkbox, confirm, input, select } from "@inquirer/prompts";
import {
  FIELD_TYPES,
  OPERATIONS,
  type FieldType,
  type IAnswers,
  type IField,
} from "../model/model.ts";
import type { IRepository } from "./repository.ts";
import { fieldProblem, nameProblem } from "./validate.ts";

/** The questions, apart from the terminal library so the tests can answer. */
export interface IPrompter {
  input(
    message: string,
    check: (value: string) => true | string,
  ): Promise<string>;
  select(message: string, choices: readonly string[]): Promise<string>;
  checkbox(message: string, choices: readonly string[]): Promise<string[]>;
  confirm(message: string, initial: boolean): Promise<boolean>;
}

export const terminalPrompter: IPrompter = {
  input: (message, check) => input({ message, validate: check }),
  select: (message, choices) =>
    select({ message, choices: choices.map((value) => ({ value })) }),
  checkbox: (message, choices) =>
    checkbox({ message, choices: choices.map((value) => ({ value })) }),
  confirm: (message, initial) => confirm({ message, default: initial }),
};

const NONE = "none";

async function limit(
  prompter: IPrompter,
  message: string,
): Promise<number | undefined> {
  const answer = await prompter.input(
    `${message} (empty for none)`,
    (value) =>
      value.trim() === "" || Number.isFinite(Number(value)) || "write a number",
  );
  const text = answer.trim();
  return text === "" ? undefined : Number(text);
}

async function field(prompter: IPrompter): Promise<IField> {
  const fieldName = await prompter.input("Name of the field", (value) => {
    const probe: IField = { name: value, type: "boolean", optional: false };
    return fieldProblem(probe) ?? true;
  });
  const type = (await prompter.select("Type", FIELD_TYPES)) as FieldType;
  const answer: IField = {
    name: fieldName,
    type,
    optional: await prompter.confirm("Is it optional?", false),
  };
  if (type === "boolean" || type === "date") return answer;
  const what = type === "string" ? "length" : "value";
  const min = await limit(prompter, `Smallest ${what}`);
  const max = await limit(prompter, `Largest ${what}`);
  const limited = {
    ...answer,
    ...(min !== undefined && { min }),
    ...(max !== undefined && { max }),
  };
  const problem = fieldProblem(limited);
  if (problem === undefined) return limited;
  console.error(`Wrong field: ${problem}`);
  return field(prompter);
}

async function fields(prompter: IPrompter): Promise<IField[]> {
  const list = [await field(prompter)];
  while (await prompter.confirm("Add another field?", false)) {
    list.push(await field(prompter));
  }
  return list;
}

/** Asks only what `given` does not have. */
export async function ask(
  given: Partial<IAnswers>,
  repository: IRepository,
  prompter: IPrompter,
): Promise<IAnswers> {
  const name = (what: "context" | "entity" | "plural", message: string) =>
    prompter.input(
      message,
      (value) => nameProblem(value, what, repository) ?? true,
    );
  const context =
    given.context ?? (await name("context", "Name of the context"));
  const entity =
    given.entity ?? (await name("entity", "Name of the entity, in singular"));
  const plural =
    given.plural ?? (await name("plural", "Name of the entity, in plural"));
  const answers: IAnswers = {
    context,
    entity,
    plural,
    fields: given.fields ?? (await fields(prompter)),
    operations:
      given.operations ?? (await prompter.checkbox("Operations", OPERATIONS)),
    transports:
      given.transports ??
      // A question without choices fails.
      (repository.transports.length === 0
        ? []
        : await prompter.checkbox("Transports", repository.transports)),
    ...(given.web !== undefined && { web: given.web }),
  };
  const clients = repository.webClients.filter((client) =>
    answers.transports.includes(client),
  );
  if (
    given.web === undefined &&
    clients.length > 0 &&
    answers.operations.includes("search")
  ) {
    const web = await prompter.select("Client of the web app", [
      NONE,
      ...clients,
    ]);
    if (web !== NONE) answers.web = web;
  }
  return answers;
}

/** Whether every answer that has no default was given. */
export const isComplete = (
  given: Partial<IAnswers>,
): given is Partial<IAnswers> &
  Pick<IAnswers, "context" | "entity" | "plural" | "fields" | "operations"> =>
  [
    given.context,
    given.entity,
    given.plural,
    given.fields,
    given.operations,
  ].every((answer) => answer !== undefined);
