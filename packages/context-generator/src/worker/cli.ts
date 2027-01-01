import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { IPrompter } from "../input/prompts.ts";
import { KEBAB_CASE } from "../input/validate.ts";
import { GeneratorError } from "../model/model.ts";
import { write } from "../output/writer.ts";
import { hasHeartbeat, workerGeneration, workerNames } from "./generation.ts";

const WHEN = `One worker can hold many contexts, so a new kind of task is usually a new
context of a worker that exists. Create another worker for a task that:

  - scales apart,
  - needs heavy dependencies of its own, such as a browser, or
  - must not affect the others when it fails.
`;

export const HELP = `Creates another worker app, from the base of apps/worker.

pnpm gen:worker [arguments]

${WHEN}
With --name there is no question.

  --name example    creates apps/example-worker (@repo/example-worker)
  --heartbeat       with the example of a scheduled task. Without it, none
  --help
`;

/** PostgreSQL cuts the names of more than 63, and the tables add to this one. */
const MAX_LENGTH = 40;

export interface IWorkerCli {
  /** The root of the repository. */
  root: string;
  prompter: IPrompter;
  isTTY: boolean;
  log: (message: string) => void;
  /** Updates the lockfile and installs, and says whether it worked. */
  install: () => boolean;
}

function nameProblem(name: string, root: string): string | undefined {
  if (!KEBAB_CASE.test(name)) return "write it in kebab-case";
  if (/(^|-)worker$/.test(name)) {
    return 'leave out "worker", which is added at the end';
  }
  if (name.length > MAX_LENGTH) return `use at most ${MAX_LENGTH} characters`;
  const { app } = workerNames(name);
  return existsSync(join(root, "apps", app))
    ? `apps/${app} already exists`
    : undefined;
}

function parse(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      options: {
        name: { type: "string" },
        heartbeat: { type: "boolean" },
        help: { type: "boolean" },
      },
    }).values;
  } catch (error) {
    throw new GeneratorError((error as Error).message);
  }
}

const nextSteps = (app: string) => `Created apps/${app}. Next:

1. Create its .env, with the PostgreSQL and the Redis of the other apps:
     cp apps/${app}/.env.example apps/${app}/.env
2. Apply its migrations, with PostgreSQL running. If it has none yet, this only
   creates their table:
     pnpm --filter @repo/${app} db:migrate
3. Start the apps: pnpm dev
4. Add its first context: see "Add a scheduled task" in apps/worker/README.md
5. It is already in infra/compose. If you use Kubernetes, add it there too: see
   "Add another worker" in infra/kubernetes/README.md
`;

export async function runWorkerCli(
  argv: string[],
  { root, prompter, isTTY, log, install }: IWorkerCli,
): Promise<void> {
  const given = parse(argv);
  if (given.help) {
    log(HELP);
    return;
  }
  if (!existsSync(join(root, "apps/worker/package.json"))) {
    throw new GeneratorError("There is no apps/worker to copy the base from");
  }
  const example = hasHeartbeat(root);
  if (given.heartbeat && !example) {
    throw new GeneratorError(
      "apps/worker no longer has the heartbeat example: leave out --heartbeat",
    );
  }
  let { name, heartbeat } = given;
  if (name === undefined) {
    if (!isTTY) throw new GeneratorError("Without a terminal, give --name");
    log(WHEN);
    name = await prompter.input(
      'Name of the worker, without "worker"',
      (value) => nameProblem(value, root) ?? true,
    );
    if (example) {
      heartbeat ??= await prompter.confirm(
        "Include the heartbeat example?",
        false,
      );
    }
  }
  const problem = nameProblem(name, root);
  if (problem !== undefined) {
    throw new GeneratorError(`Wrong name "${name}": ${problem}`);
  }
  const names = workerNames(name);
  const written = await write(
    root,
    workerGeneration(root, names, heartbeat ?? false),
  );
  log(`${written.length} files written.`);
  const installed = install();
  log(nextSteps(names.app));
  if (!installed) {
    throw new GeneratorError(
      'The worker is written, but not installed: run "pnpm install"',
    );
  }
}
