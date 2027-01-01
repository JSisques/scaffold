import { parseArgs } from "node:util";
import { assertValid, type IAnswers } from "./answers.ts";
import { SetupError } from "./error.ts";
import { APPS, EXTRAS, TRANSPORTS, WEB_CLIENTS } from "./parts.ts";
import { type Files, type IState, plan, STATE } from "./plan.ts";
import { ask, type IPrompter } from "./prompts.ts";

export const HELP = `Removes what the project does not need, and gives it its name.

pnpm run setup [arguments]

With --name and --apps there is no question, and what is not given is not kept.

  --name my-project          in kebab-case
  --description "..."        in one line
  --apps api,worker,web      the api, the worker, or both. The web app needs the api
  --transports rest,graphql,mcp,trpc,grpc
  --web-client rest          or trpc, graphql: one of the transports
  --notes                    the example of the api and the web app. gRPC needs it
  --heartbeat                the example of the worker
  --jobs                     the api enqueues jobs for the worker. It needs REST and
                             the notes
  --events                   the integration events of the api
  --kubernetes               the manifests of infra/kubernetes
  --setup                    keep this script
  --help
`;

const NEXT_STEPS = `The project is ready. Next:

- Look at what changed: git status, git diff
- Commit it: git add -A && git commit -m "chore: set up the project"
- Create the .env of each app from its example, and start its services: see the
  README of each app
- Start it: pnpm dev
- Check the holder in LICENSE
`;

/** The repository and the commands, apart so that the specs replace them. */
export interface IHost {
  prompter: IPrompter;
  isTTY: boolean;
  log: (message: string) => void;
  /** The paths with changes that are not committed. */
  changes: () => string[];
  read: () => Files;
  /** Leaves the files as they are in `after`. */
  write: (before: Files, after: Files) => void;
  /** Runs pnpm, and says whether it worked. */
  pnpm: (...args: string[]) => boolean;
}

const list = <T extends string>(
  argument: string,
  value: string | undefined,
  known: readonly T[],
): T[] | undefined =>
  value
    ?.split(",")
    .filter(Boolean)
    .map((item) => {
      const found = known.find((name) => name === item);
      if (found === undefined) {
        throw new SetupError(
          `Wrong --${argument} "${item}": use ${known.join(", ")}`,
        );
      }
      return found;
    });

function parse(argv: string[]) {
  const flag = { type: "boolean" } as const;
  // `multiple`, to see what is given twice: it would be ignored.
  const text = { type: "string", multiple: true } as const;
  let given;
  try {
    given = parseArgs({
      args: argv,
      options: {
        name: text,
        description: text,
        apps: text,
        transports: text,
        "web-client": text,
        notes: flag,
        heartbeat: flag,
        jobs: flag,
        events: flag,
        kubernetes: flag,
        setup: flag,
        help: flag,
      },
    }).values;
  } catch (error) {
    throw new SetupError((error as Error).message);
  }
  const one = (argument: keyof typeof given) => {
    const values = given[argument];
    if (!Array.isArray(values)) return undefined;
    if (values.length > 1) {
      throw new SetupError(`--${argument} is given ${values.length} times`);
    }
    return values[0];
  };
  return {
    ...given,
    name: one("name"),
    description: one("description"),
    apps: one("apps"),
    transports: one("transports"),
    "web-client": one("web-client"),
  };
}

function answersOf(given: ReturnType<typeof parse>): Partial<IAnswers> {
  const apps = list("apps", given.apps, APPS);
  const transports = list("transports", given.transports, TRANSPORTS);
  const webClients = list("web-client", given["web-client"], WEB_CLIENTS);
  if (webClients && webClients.length > 1) {
    throw new SetupError("Wrong --web-client: the web app keeps only one");
  }
  const webClient = webClients?.[0];
  const extras = EXTRAS.filter((extra) => given[extra]);
  return {
    ...(given.name !== undefined && { name: given.name }),
    ...(given.description !== undefined && { description: given.description }),
    ...(apps && { apps }),
    ...(transports && { transports }),
    ...(webClient && { webClient }),
    ...(extras.length > 0 && { extras }),
  };
}

const hasScript = (files: Files, script: string) => {
  const { scripts } = JSON.parse(files.get("package.json")!) as {
    scripts: Record<string, string>;
  };
  return Object.hasOwn(scripts, script);
};

export async function runSetup(argv: string[], host: IHost): Promise<void> {
  const given = parse(argv);
  if (given.help) {
    host.log(HELP);
    return;
  }
  const changes = host.changes();
  if (changes.length > 0) {
    throw new SetupError(
      `Commit or discard your changes first, so that git can undo this one:\n${changes
        .slice(0, 10)
        .join("\n")}`,
    );
  }
  const before = host.read();
  const state = JSON.parse(before.get(STATE)!) as IState;
  const available = new Set(state.parts);
  const known = answersOf(given);
  // Its name is already in the whole project.
  if (state.used) {
    if (known.name !== undefined && known.name !== state.name) {
      throw new SetupError(`The project is already called ${state.name}`);
    }
    if (known.description !== undefined) {
      throw new SetupError("The project already has its description");
    }
    known.name = state.name;
    known.description = "";
  }
  const isComplete = known.name !== undefined && known.apps !== undefined;
  if (!isComplete && !host.isTTY) {
    throw new SetupError("Without a terminal, give --name and --apps");
  }
  const answers: IAnswers =
    known.name !== undefined && known.apps !== undefined
      ? {
          description: "",
          transports: [],
          extras: [],
          ...known,
          name: known.name,
          apps: known.apps,
        }
      : await ask(known, available, host.prompter);
  assertValid(answers, available);
  const after = plan(before, state, answers);

  host.write(before, after);
  const commands = [
    // In CI, pnpm does not update the lockfile by default.
    ["install", "--no-frozen-lockfile"],
    ...["openapi", "graphql", "proto"]
      .filter((script) => hasScript(after, script))
      .map((script) => ["run", script]),
    ["run", "check"],
    ["run", "test"],
  ];
  for (const command of commands) {
    if (!host.pnpm(...command)) {
      throw new SetupError(
        `The files are written, but "pnpm ${command.join(" ")}" failed`,
      );
    }
  }
  host.log(NEXT_STEPS);
}
