import { SetupError } from "./error.ts";
import {
  type App,
  APPS,
  type Extra,
  EXTRAS,
  type Part,
  type Transport,
  TRANSPORTS,
  type WebClient,
  WEB_CLIENTS,
} from "./parts.ts";

export interface IAnswers {
  name: string;
  description: string;
  apps: App[];
  transports: Transport[];
  webClient?: WebClient;
  extras: Extra[];
}

/** The names of Kubernetes have at most 63, and the ones here add to it. */
const MAX_NAME = 40;

/** YAML does not read them as texts, or PostgreSQL already has them. */
const TAKEN = ["true", "false", "null", "yes", "no", "on", "off", "postgres"];

export function nameProblem(name: string): string | undefined {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) {
    return "write it in kebab-case, such as my-project";
  }
  if (name.length > MAX_NAME) return `use at most ${MAX_NAME} characters`;
  return TAKEN.includes(name) ? "choose another, this one is taken" : undefined;
}

export const descriptionProblem = (text: string): string | undefined =>
  /[\n\r]/.test(text) ? "write it in one line" : undefined;

/** Why an extra cannot be chosen with the rest, or nothing if it can. */
export function extraProblem(
  extra: Extra,
  { apps, transports, extras }: Omit<IAnswers, "name" | "description">,
): string | undefined {
  const needs = (isThere: boolean, what: string) =>
    isThere ? undefined : `it needs ${what}`;
  switch (extra) {
    case "notes":
    case "events":
      return needs(apps.includes("api"), "the api");
    case "heartbeat":
      return needs(apps.includes("worker"), "the worker");
    case "jobs":
      return needs(
        apps.includes("api") &&
          apps.includes("worker") &&
          transports.includes("rest") &&
          extras.includes("notes"),
        "the api, the worker, REST and the notes example, whose report is the job",
      );
    case "kubernetes":
    case "setup":
      return undefined;
  }
}

export const needsNotes = (transports: readonly Transport[]): boolean =>
  transports.includes("grpc");

/** Checks the answers together. */
export function assertValid(answers: IAnswers, available: Set<Part>): void {
  const fail = (what: string, problem: string) => {
    throw new SetupError(`Wrong ${what}: ${problem}`);
  };
  const { name, description, apps, transports, webClient, extras } = answers;
  const wrongName = nameProblem(name);
  if (wrongName) fail(`name "${name}"`, wrongName);
  const wrongDescription = descriptionProblem(description);
  if (wrongDescription) fail("description", wrongDescription);
  if (!apps.includes("api") && !apps.includes("worker")) {
    fail("apps", "keep the api, the worker, or both");
  }
  if (apps.includes("web") && !apps.includes("api")) {
    fail("apps", "the web app needs the api");
  }
  if (apps.includes("api") !== transports.length > 0) {
    fail(
      "transports",
      apps.includes("api") ? "the api needs one" : "only the api has them",
    );
  }
  if (apps.includes("web") !== (webClient !== undefined)) {
    fail(
      "client of the web app",
      apps.includes("web") ? "choose one" : "there is no web app",
    );
  }
  if (webClient && !transports.includes(webClient)) {
    fail("client of the web app", `the api has no ${webClient}`);
  }
  for (const extra of extras) {
    const problem = extraProblem(extra, answers);
    if (problem) fail(extra, problem);
  }
  if (needsNotes(transports) && !extras.includes("notes")) {
    fail("transports", "gRPC needs the notes example, whose contract it has");
  }
  const gone = [...partsOf(answers)].find((part) => !available.has(part));
  if (gone) fail(gone, "it was already removed");
}

export const partsOf = ({
  apps,
  transports,
  webClient,
  extras,
}: Omit<IAnswers, "name" | "description">): Set<Part> =>
  new Set<Part>([
    ...apps,
    ...transports,
    ...(webClient ? [`web-${webClient}` as const] : []),
    ...extras,
  ]);

/** Every combination that the script accepts. */
export function* combinations(): Generator<
  Omit<IAnswers, "name" | "description">
> {
  const subsets = <T>(items: readonly T[]): T[][] =>
    items.reduce<T[][]>(
      (all, item) => [...all, ...all.map((some) => [...some, item])],
      [[]],
    );
  for (const apps of subsets(APPS)) {
    for (const transports of subsets(TRANSPORTS)) {
      for (const webClient of [undefined, ...WEB_CLIENTS]) {
        for (const extras of subsets(EXTRAS)) {
          const answers = {
            apps,
            transports,
            extras,
            ...(webClient && { webClient }),
          };
          try {
            assertValid(
              { name: "a", description: "", ...answers },
              partsOf(answers),
            );
          } catch {
            continue;
          }
          yield answers;
        }
      }
    }
  }
}
