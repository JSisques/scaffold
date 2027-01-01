import { help, parseArguments } from "./input/arguments.ts";
import { ask, isComplete, type IPrompter } from "./input/prompts.ts";
import { readRepository } from "./input/repository.ts";
import { validate } from "./input/validate.ts";
import { GeneratorError, type IAnswers } from "./model/model.ts";
import { nextSteps } from "./output/next-steps.ts";
import { write } from "./output/writer.ts";
import { apiTemplates } from "./templates/api/index.ts";
import { webTemplates } from "./templates/web/index.ts";

export interface ICli {
  /** The root of the repository. */
  root: string;
  prompter: IPrompter;
  isTTY: boolean;
  log: (message: string) => void;
  /** Runs a script of the root `package.json`, and says whether it worked. */
  run: (script: string) => boolean;
}

/** The documents that a transport writes from its code. */
const DOCUMENTS = { rest: "openapi", graphql: "graphql" } as const;

async function answers(argv: string[], cli: ICli): Promise<IAnswers | null> {
  const { help, ...given } = parseArguments(argv);
  if (help) return null;
  if (isComplete(given)) return { transports: [], ...given };
  if (!cli.isTTY) {
    const missing = (
      ["context", "entity", "plural", "fields", "operations"] as const
    )
      .filter((name) => given[name] === undefined)
      .map((name) => (name === "fields" ? "--field" : `--${name}`));
    throw new GeneratorError(
      `Without a terminal, give every argument. Missing: ${missing.join(", ")}`,
    );
  }
  return ask(given, readRepository(cli.root), cli.prompter);
}

export async function runCli(argv: string[], cli: ICli): Promise<void> {
  const asked = await answers(argv, cli);
  if (asked === null) {
    cli.log(help(readRepository(cli.root)));
    return;
  }
  const repository = readRepository(cli.root);
  const model = validate(asked, repository);
  const generation = apiTemplates(model);
  if (model.web !== undefined) {
    const web = webTemplates(model, model.web, repository);
    generation.files.push(...web.files);
    generation.edits.push(...web.edits);
  }
  const written = await write(cli.root, generation);
  cli.log(`${written.length} files written.`);
  const failed = model.transports
    .flatMap((transport) =>
      transport === "rest" || transport === "graphql"
        ? [DOCUMENTS[transport]]
        : [],
    )
    .filter((script) => !cli.run(script));
  cli.log(nextSteps(model));
  if (failed.length > 0) {
    throw new GeneratorError(
      `The context is written, but a document was not: run ${failed
        .map((script) => `"pnpm run ${script}"`)
        .join(" and ")}`,
    );
  }
}
