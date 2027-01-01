import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
  GeneratorError,
  type IEdit,
  type IFile,
  type IGeneration,
} from "../model/model.ts";
import { toName } from "../model/names.ts";
import { workerReadme } from "./readme.ts";

/** What the new worker does not share with any other one. */
export interface IWorkerNames {
  /** `example-worker`: the folder, the package, the services and the prefix. */
  app: string;
  /** `EXAMPLE_WORKER_PORT`: `pnpm dev` gives the same variables to every app. */
  portVariable: string;
  /** `example-worker-heartbeat`: the file of the entity of the example. */
  heartbeatFile: string;
  /** `ExampleWorkerHeartbeatEntity`. MikroORM takes the table from it. */
  heartbeatEntity: string;
  /**
   * `example_worker_heartbeat`: the apps share the database, and the first
   * worker has this example too.
   */
  heartbeatTable: string;
}

export function workerNames(name: string): IWorkerNames {
  const app = `${name}-worker`;
  const heartbeat = toName(`${app}-heartbeat`);
  return {
    app,
    portVariable: `${toName(app).constant}_PORT`,
    heartbeatFile: heartbeat.kebab,
    heartbeatEntity: `${heartbeat.pascal}Entity`,
    // As the naming strategy of MikroORM does.
    heartbeatTable: heartbeat.pascal
      .replace(/([a-z])([A-Z])/g, "$1_$2")
      .toLowerCase(),
  };
}

const BASE = "apps/worker";
const MIGRATIONS = "src/core/database/migrations";

/**
 * Named one by one, so that a file with secrets is never copied. Not
 * `docker-compose.yml`: every worker uses the same Redis.
 */
const ROOT_FILES = [
  ".env.example",
  "Dockerfile",
  "Dockerfile.dockerignore",
  "eslint.config.mjs",
  "package.json",
  "tsconfig.build.json",
  "tsconfig.json",
  "turbo.json",
  "vitest.config.mts",
];

/** The end-to-end specs that need no context. */
const BASE_SPECS = [
  "app.e2e-spec.ts",
  "process.e2e-spec.ts",
  "queue-jobs.e2e-spec.ts",
];

export const hasHeartbeat = (root: string) =>
  existsSync(join(root, BASE, "src/contexts/heartbeat"));

/** Without the marks of `pnpm run setup`, which only knows the first worker. */
const withoutMarks = (content: string) =>
  content
    .replace(/^\s*(?:\/\/|#) setup:(?:if|end)\b.*\n/gm, "")
    .replace(/ (?:\/\/|#) setup:\w+ .*$/gm, "");

const read = (root: string, path: string) =>
  withoutMarks(readFileSync(join(root, path), "utf8"));

/** The files of a folder of the first worker, with paths from that worker. */
const under = (root: string, folder: string): string[] =>
  readdirSync(join(root, BASE, folder), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(join(root, BASE), join(entry.parentPath, entry.name)).replaceAll(
        "\\",
        "/",
      ),
    )
    .sort();

/** Replaces something that has to be there. */
function replace(
  content: string,
  path: string,
  what: RegExp,
  by: string,
): string {
  if (!what.test(content)) {
    throw new GeneratorError(`Cannot copy ${path}: it has no ${what.source}`);
  }
  return content.replace(what, () => by);
}

function defaultPort(root: string, app: string): number | undefined {
  const path = join(root, `apps/${app}/src/core/config/port.ts`);
  if (!existsSync(path)) return undefined;
  const port = /\bDEFAULT_PORT = (\d+);/.exec(readFileSync(path, "utf8"))?.[1];
  return port === undefined ? undefined : Number(port);
}

/** The port of the first worker, and the next one that no app has. */
function ports(root: string): { from: number; to: number } {
  const from = defaultPort(root, "worker");
  if (from === undefined) {
    throw new GeneratorError(
      `Cannot copy ${BASE}/src/core/config/port.ts: it has no DEFAULT_PORT`,
    );
  }
  const taken = readdirSync(join(root, "apps")).map((app) =>
    defaultPort(root, app),
  );
  let to = from;
  while (taken.includes(to)) to++;
  return { from, to };
}

const contextsModule = (heartbeat: boolean) => `${
  heartbeat
    ? `import { Module } from "@nestjs/common";
import { HeartbeatModule } from "./heartbeat/heartbeat.module";

const CONTEXT_MODULES = [
  // Example context
  HeartbeatModule,
];`
    : `import { Module, type Type } from "@nestjs/common";

const CONTEXT_MODULES: Type[] = [];`
}

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
`;

/** The history of the tables: only the one of the example, with its new name. */
function migrations(
  root: string,
  { app, heartbeatTable }: IWorkerNames,
  heartbeat: boolean,
): IFile[] {
  const path = `${BASE}/${MIGRATIONS}/.snapshot-worker.json`;
  // Without a snapshot MikroORM compares with the database, and the next
  // migration would drop the tables of the other apps.
  if (!existsSync(join(root, path))) {
    throw new GeneratorError(`Cannot copy ${path}: it does not exist`);
  }
  const snapshot = JSON.parse(read(root, path)) as {
    tables: { name: string }[];
  };
  snapshot.tables = snapshot.tables.filter(
    ({ name }) => heartbeat && name === "heartbeat",
  );
  const renamed = (content: string) =>
    content.replace(
      /"heartbeat(_pkey)?"/g,
      (_, suffix: string | undefined) => `"${heartbeatTable}${suffix ?? ""}"`,
    );
  const history = under(root, MIGRATIONS)
    .filter((file) => heartbeat && file.endsWith(".ts"))
    .map((file) => ({ file, content: read(root, `${BASE}/${file}`) }))
    .filter(({ content }) => content.includes('"heartbeat"'))
    .map(({ file, content }) => ({
      path: `apps/${app}/${file}`,
      content: renamed(content),
    }));
  return [
    {
      path: `apps/${app}/${MIGRATIONS}/.snapshot-${app}.json`,
      content: renamed(JSON.stringify(snapshot)),
    },
    ...history,
  ];
}

/** The entity of the example, and its table in the SQL of the tests. */
function renameHeartbeat(
  { path, content }: IFile,
  { heartbeatFile, heartbeatEntity, heartbeatTable }: IWorkerNames,
): IFile {
  const file = (text: string) =>
    text.replaceAll(
      "/entities/heartbeat/heartbeat.entity",
      `/entities/${heartbeatFile}/${heartbeatFile}.entity`,
    );
  const text = file(content).replaceAll(
    /\bHeartbeatEntity\b/g,
    heartbeatEntity,
  );
  return {
    path: file(path),
    content: path.endsWith(".e2e-spec.ts")
      ? text
          .replace(/\b(from|table) heartbeat\b/g, `$1 ${heartbeatTable}`)
          .replaceAll("'heartbeat'::regclass", `'${heartbeatTable}'::regclass`)
      : text,
  };
}

/** Files of the first worker that every worker has, and the ones of the example. */
function copied(root: string, heartbeat: boolean): string[] {
  const isCopied = (path: string) => {
    if (path.startsWith("src/contexts/")) {
      return heartbeat && path.startsWith("src/contexts/heartbeat/");
    }
    if (path.startsWith(`${MIGRATIONS}/`)) return false;
    if (!path.endsWith(".e2e-spec.ts")) return true;
    const spec = path.replace("test/", "");
    return (
      BASE_SPECS.includes(spec) || (heartbeat && spec.startsWith("heartbeat"))
    );
  };
  return [
    ...ROOT_FILES.filter((file) => existsSync(join(root, BASE, file))),
    ...["src", "test"].flatMap((folder) => under(root, folder)),
  ].filter(isCopied);
}

/** Without the dependency that only the jobs of the api need. */
function withoutContracts(manifest: string): string {
  const json = JSON.parse(manifest) as { dependencies: Record<string, string> };
  delete json.dependencies["@repo/contracts"];
  return JSON.stringify(json, null, 2);
}

/** Adds copies of the services of the first worker, after them. */
function servicesEdit(
  path: string,
  app: string,
  port: { from: number; to: number },
): IEdit {
  return {
    path,
    apply: (content) => {
      if (new RegExp(`^ {2}${app}(-migrate)?:`, "m").test(content)) {
        throw new GeneratorError(`${path} already has a service ${app}`);
      }
      const lines = content.trimEnd().split("\n");
      const blocks = ["worker-migrate", "worker"].map((service) => {
        const start = lines.indexOf(`  ${service}:`);
        if (start === -1) {
          throw new GeneratorError(
            `Cannot edit ${path}: it has no service ${service}`,
          );
        }
        // Up to the next service, its comment, or the next part of the file.
        const next = lines.findIndex(
          (line, index) => index > start && /^ {0,2}\S/.test(line),
        );
        const end = next === -1 ? lines.length : next;
        return { end, text: lines.slice(start, end).join("\n").trimEnd() };
      });
      const added = withoutMarks(blocks.map(({ text }) => text).join("\n\n"))
        // Not the comments.
        .replace(/^(?!\s*#).*$/gm, (line) =>
          line
            .replace(/\bworker\b/g, app)
            .replace(`:${port.from}/`, `:${port.to}/`),
        );
      const { end } = blocks[1]!;
      const before = lines.slice(0, end).join("\n").trimEnd();
      return `${before}\n\n${added}\n\n${lines.slice(end).join("\n")}`
        .trimEnd()
        .concat("\n");
    },
  };
}

/**
 * Another worker, copied from the first one so that its base cannot get old.
 * Only its names change.
 */
export function workerGeneration(
  root: string,
  names: IWorkerNames,
  heartbeat: boolean,
): IGeneration {
  const port = ports(root);
  const { app, portVariable } = names;
  const rename = (path: string, content: string) => {
    const text = content
      .replaceAll(/@repo\/worker\b/g, `@repo/${app}`)
      // The Redis of the first worker is the one of all of them.
      .replaceAll(/\bapps\/worker\b(?!\/docker-compose)/g, `apps/${app}`)
      .replaceAll(/\bWORKER_PORT\b/g, portVariable)
      .replaceAll(new RegExp(`\\b${port.from}\\b`, "g"), `${port.to}`);
    if (path === "package.json") return withoutContracts(text);
    if (path === "src/core/worker/worker-name.constants.ts") {
      return replace(text, `${BASE}/${path}`, /"worker"/, `"${app}"`);
    }
    // Without a schedule to watch there is no indicator.
    return !heartbeat && path === "test/app.e2e-spec.ts"
      ? text.replace(/^\s*schedules: .*\n/gm, "")
      : text;
  };
  return {
    files: [
      ...copied(root, heartbeat)
        .map((path) => ({
          path: `apps/${app}/${path}`,
          content: rename(path, read(root, `${BASE}/${path}`)),
        }))
        .map((file) => (heartbeat ? renameHeartbeat(file, names) : file)),
      {
        path: `apps/${app}/src/contexts/contexts.module.ts`,
        content: contextsModule(heartbeat),
      },
      ...migrations(root, names, heartbeat),
      {
        path: `apps/${app}/README.md`,
        content: workerReadme(names, port.to, heartbeat),
      },
    ],
    edits: ["compose.yml", "compose.images.yml"].map((file) =>
      servicesEdit(`infra/compose/${file}`, app, port),
    ),
  };
}
