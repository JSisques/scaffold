import { checkbox, confirm, input, select } from "@inquirer/prompts";
import {
  descriptionProblem,
  extraProblem,
  type IAnswers,
  nameProblem,
  needsNotes,
} from "./answers.ts";
import {
  APPS,
  type Extra,
  EXTRAS,
  type Part,
  TRANSPORTS,
  WEB_CLIENTS,
} from "./parts.ts";

/** The questions, apart so that the specs answer them. */
export interface IPrompter {
  input(
    message: string,
    validate: (value: string) => string | true,
  ): Promise<string>;
  confirm(message: string, byDefault: boolean): Promise<boolean>;
  /** Everything is chosen at the start, and one has to stay. */
  checkbox<T extends string>(
    message: string,
    choices: readonly T[],
  ): Promise<T[]>;
  select<T extends string>(message: string, choices: readonly T[]): Promise<T>;
}

export const terminalPrompter: IPrompter = {
  input: (message, validate) => input({ message, validate }),
  confirm: (message, byDefault) => confirm({ message, default: byDefault }),
  checkbox: (message, choices) =>
    checkbox({
      message,
      required: true,
      choices: choices.map((value) => ({ value, checked: true })),
    }),
  select: (message, choices) =>
    select({ message, choices: choices.map((value) => ({ value })) }),
};

const QUESTIONS: Record<Extra, [message: string, byDefault: boolean]> = {
  notes: ["Keep the notes example?", true],
  heartbeat: ["Keep the heartbeat example of the worker?", true],
  jobs: [
    "Let the api enqueue jobs for the worker? The api then needs Redis",
    false,
  ],
  events: [
    "Keep the integration events (outbox and consumer)? The api then needs Redis",
    false,
  ],
  kubernetes: ["Keep the Kubernetes manifests?", true],
  setup: ["Keep this setup script?", false],
};

/** Asks only what `given` does not have, and only what the rest allows. */
export async function ask(
  given: Partial<IAnswers>,
  available: Set<Part>,
  prompter: IPrompter,
): Promise<IAnswers> {
  const name =
    given.name ??
    (await prompter.input(
      "Name of the project",
      (value) => nameProblem(value) ?? true,
    ));
  const description =
    given.description ??
    (await prompter.input(
      "Description, in one line",
      (value) => descriptionProblem(value) ?? true,
    ));
  const apps =
    given.apps ??
    (await prompter.checkbox(
      "Apps (at least the api or the worker; the web app needs the api)",
      APPS.filter((app) => available.has(app)),
    ));
  const transports =
    given.transports ??
    (apps.includes("api")
      ? await prompter.checkbox(
          "Transports of the api (gRPC needs the notes example)",
          TRANSPORTS.filter((transport) => available.has(transport)),
        )
      : []);
  const clients = WEB_CLIENTS.filter(
    (client) => transports.includes(client) && available.has(`web-${client}`),
  );
  const webClient =
    given.webClient ??
    (apps.includes("web") && clients.length > 0
      ? await prompter.select("Client of the web app", clients)
      : undefined);
  const extras = [...(given.extras ?? [])];
  for (const extra of given.extras ? [] : EXTRAS) {
    if (!available.has(extra)) continue;
    if (extraProblem(extra, { apps, transports, extras })) continue;
    const isForced = extra === "notes" && needsNotes(transports);
    if (isForced || (await prompter.confirm(...QUESTIONS[extra]))) {
      extras.push(extra);
    }
  }
  return {
    name,
    description,
    apps,
    transports,
    extras,
    ...(webClient && { webClient }),
  };
}
