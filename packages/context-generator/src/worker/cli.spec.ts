import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IPrompter } from "../input/prompts.ts";
import { fixture, snapshot } from "../testing/fixture.ts";
import { HELP, runWorkerCli, type IWorkerCli } from "./cli.ts";

const MIGRATIONS = "src/core/database/migrations";
const COMPOSE = "infra/compose/compose.yml";
const IMAGES = "infra/compose/compose.images.yml";

const FILES: Record<string, string> = {
  "apps/api/src/core/config/port.ts": "const DEFAULT_PORT = 3000;\n",
  // Another worker, with the port after the first one.
  "apps/mail-worker/src/core/config/port.ts": "const DEFAULT_PORT = 3002;\n",
  "apps/worker/.env.example": "# WORKER_PORT=3001\n",
  "apps/worker/.env.local": "SECRET=1\n",
  "apps/worker/docker-compose.yml": "name: scaffold-worker\n",
  "apps/worker/README.md": "# The first worker\n",
  "apps/worker/Dockerfile": `RUN pnpm --filter "@repo/worker..." build
COPY --from=build /repo/apps/worker/dist ./dist
EXPOSE 3001
`,
  "apps/worker/package.json": JSON.stringify({
    name: "@repo/worker",
    dependencies: { "@repo/contracts": "workspace:*", bullmq: "6.9.2" },
  }),
  "apps/worker/turbo.json": `{ "passThroughEnv": ["WORKER_PORT"] }\n`,
  "apps/worker/dist/main.js": "",
  "apps/worker/src/main.ts": "",
  "apps/worker/src/core/config/port.ts": `const DEFAULT_PORT = 3001;
export const port = process.env["WORKER_PORT"] ?? DEFAULT_PORT;
`,
  "apps/worker/src/core/worker/worker-name.constants.ts": `export const WORKER_NAME = "worker";
`,
  "apps/worker/src/contexts/contexts.module.ts": "NoteReportsModule;\n",
  "apps/worker/src/contexts/note-reports/note-reports.module.ts": "",
  "apps/worker/src/contexts/heartbeat/heartbeat.module.ts": `import { HeartbeatEntity } from "./infrastructure/entities/heartbeat/heartbeat.entity";
`,
  "apps/worker/src/contexts/heartbeat/infrastructure/entities/heartbeat/heartbeat.entity.ts": `export const HeartbeatEntity = defineEntity({
  name: "HeartbeatEntity",
});
`,
  [`apps/worker/${MIGRATIONS}/.snapshot-worker.json`]: JSON.stringify({
    name: "public",
    tables: [
      { name: "heartbeat", indexes: [{ keyName: "heartbeat_pkey" }] },
      { name: "note_report" },
    ],
  }),
  [`apps/worker/${MIGRATIONS}/Migration1.ts`]:
    'sql(`create table "heartbeat" ("id" uuid)`);\n',
  [`apps/worker/${MIGRATIONS}/Migration2.ts`]:
    'sql(`create table "note_report" ("id" uuid)`);\n',
  "apps/worker/test/queue.ts": "",
  "apps/worker/test/app.e2e-spec.ts": `// docker compose -f apps/worker/docker-compose.yml
const body = {
  jobs: healthy,
  schedules: healthy, // setup:if heartbeat
};
`,
  "apps/worker/test/heartbeat.e2e-spec.ts": `execute("select id from heartbeat where id = ?");
execute("lock table heartbeat in access exclusive mode");
execute("select 1 where relation = 'heartbeat'::regclass");
openQueue("heartbeat-record");
`,
  "apps/worker/test/note-reports.e2e-spec.ts": "",
  [COMPOSE]: `services:
  redis:
    image: redis

  # The migrations of the worker.
  worker-migrate:
    build: &worker-build
      dockerfile: apps/worker/Dockerfile

  worker:
    build: *worker-build
    # setup:if heartbeat
    # The worker has a minute.
    stop_grace_period: 1m
    # setup:end
    healthcheck:
      test: ["CMD", "wget", "http://127.0.0.1:3001/health/ready"]

# Only the volumes.
volumes:
  redis-data:
`,
  [IMAGES]: `services:
  worker-migrate:
    image: \${IMAGE_PREFIX}-worker:\${IMAGE_VERSION}

  worker:
    image: \${IMAGE_PREFIX}-worker:\${IMAGE_VERSION}
`,
};

const fail = () => assert.fail("it asked a question");
const noQuestions: IPrompter = {
  input: fail,
  select: fail,
  checkbox: fail,
  confirm: fail,
};

function cli(changes: Partial<IWorkerCli> = {}, files = FILES) {
  const root = fixture(files);
  const logged: string[] = [];
  let installs = 0;
  const options: IWorkerCli = {
    root,
    prompter: noQuestions,
    isTTY: false,
    log: (message) => void logged.push(message),
    install: () => {
      installs++;
      return true;
    },
    ...changes,
  };
  return { root, logged, options, installs: () => installs };
}

const without = (...parts: string[]) =>
  Object.fromEntries(
    Object.entries(FILES).filter(
      ([path]) => !parts.some((part) => path.includes(part)),
    ),
  );

async function generate(args: string[], files = FILES) {
  const { root, logged, options, installs } = cli({}, files);
  await runWorkerCli(args, options);
  const all = snapshot(root);
  const app = Object.fromEntries(
    Object.entries(all)
      .filter(([path]) => path.startsWith("apps/example-worker/"))
      .map(([path, text]) => [path.replace("apps/example-worker/", ""), text]),
  );
  return { all, app, logged, installs: installs() };
}

describe("runWorkerCli", () => {
  it("creates a worker with names, port and tables of its own", async () => {
    const { app, all, logged, installs } = await generate([
      "--name",
      "example",
      "--heartbeat",
    ]);

    assert.deepEqual(JSON.parse(app["package.json"]!), {
      name: "@repo/example-worker",
      dependencies: { bullmq: "6.9.2" },
    });
    assert.equal(
      app["Dockerfile"],
      `RUN pnpm --filter "@repo/example-worker..." build
COPY --from=build /repo/apps/example-worker/dist ./dist
EXPOSE 3003
`,
    );
    assert.equal(app[".env.example"], "# EXAMPLE_WORKER_PORT=3003\n");
    assert.match(app["turbo.json"]!, /"EXAMPLE_WORKER_PORT"/);
    assert.match(app["src/core/config/port.ts"]!, /DEFAULT_PORT = 3003;/);
    assert.match(
      app["src/core/config/port.ts"]!,
      /process\.env\["EXAMPLE_WORKER_PORT"\]/,
    );
    assert.match(
      app["src/core/worker/worker-name.constants.ts"]!,
      /"example-worker"/,
    );
    // The Redis is the one of the first worker.
    assert.match(
      app["test/app.e2e-spec.ts"]!,
      /apps\/worker\/docker-compose\.yml/,
    );
    assert.match(app["README.md"]!, /# @repo\/example-worker/);
    assert.match(app["README.md"]!, /3003/);
    assert.equal(installs, 1);
    assert.match(logged.at(-1)!, /--filter @repo\/example-worker db:migrate/);
    // The apps that exist stay as they were.
    for (const [path, content] of Object.entries(FILES)) {
      if (path.startsWith("apps/")) assert.equal(all[path], content);
    }
  });

  it("says to create the .env before the migrations, which read it", async () => {
    const { logged } = await generate(["--name", "example"]);

    assert.match(
      logged.at(-1)!,
      /cp apps\/example-worker\/\.env\.example apps\/example-worker\/\.env\n[\s\S]*db:migrate/,
    );
  });

  it("copies the example with a table of its own, and no other context", async () => {
    const { app } = await generate(["--name", "example", "--heartbeat"]);

    assert.match(
      app["src/contexts/contexts.module.ts"]!,
      /\[\n {2}\/\/ Example context\n {2}HeartbeatModule,\n\]/,
    );
    assert.equal(
      app[
        "src/contexts/heartbeat/infrastructure/entities/example-worker-heartbeat/example-worker-heartbeat.entity.ts"
      ],
      `export const ExampleWorkerHeartbeatEntity = defineEntity({
  name: "ExampleWorkerHeartbeatEntity",
});
`,
    );
    assert.equal(
      app["src/contexts/heartbeat/heartbeat.module.ts"],
      `import { ExampleWorkerHeartbeatEntity } from "./infrastructure/entities/example-worker-heartbeat/example-worker-heartbeat.entity";
`,
    );
    assert.equal(
      app["test/heartbeat.e2e-spec.ts"],
      `execute("select id from example_worker_heartbeat where id = ?");
execute("lock table example_worker_heartbeat in access exclusive mode");
execute("select 1 where relation = 'example_worker_heartbeat'::regclass");
openQueue("heartbeat-record");
`,
    );
    assert.deepEqual(
      JSON.parse(app[`${MIGRATIONS}/.snapshot-example-worker.json`]!),
      {
        name: "public",
        tables: [
          {
            name: "example_worker_heartbeat",
            indexes: [{ keyName: "example_worker_heartbeat_pkey" }],
          },
        ],
      },
    );
    assert.match(
      app[`${MIGRATIONS}/Migration1.ts`]!,
      /create table "example_worker_heartbeat"/,
    );
    assert.deepEqual(
      Object.keys(app).filter((path) =>
        /Migration2|note-reports|dist|docker-compose|\.local/.test(path),
      ),
      [],
    );
    assert.match(app["test/app.e2e-spec.ts"]!, /schedules/);
  });

  for (const [name, files] of [
    ["leaves the example out", FILES],
    [
      "works when the first worker has no example",
      {
        ...without("heartbeat", "Migration"),
        [`apps/worker/${MIGRATIONS}/.snapshot-worker.json`]: '{"tables":[]}',
      },
    ],
  ] as const) {
    it(name, async () => {
      const { app } = await generate(["--name", "example"], files);

      assert.match(
        app["src/contexts/contexts.module.ts"]!,
        /const CONTEXT_MODULES: Type\[\] = \[\];/,
      );
      // An empty one: without it, a migration drops the tables of the others.
      assert.deepEqual(
        JSON.parse(app[`${MIGRATIONS}/.snapshot-example-worker.json`]!).tables,
        [],
      );
      assert.doesNotMatch(app["test/app.e2e-spec.ts"]!, /schedules/);
      assert.doesNotMatch(
        Object.entries(app).flat().join("\n"),
        /heartbeat|Migration1/i,
      );
    });
  }

  it("adds its services to Compose, after the ones of the worker", async () => {
    const { all } = await generate(["--name", "example"]);

    assert.equal(
      all[COMPOSE],
      FILES[COMPOSE]!.replace(
        "\n# Only the volumes",
        `
  example-worker-migrate:
    build: &example-worker-build
      dockerfile: apps/example-worker/Dockerfile

  example-worker:
    build: *example-worker-build
    # The worker has a minute.
    stop_grace_period: 1m
    healthcheck:
      test: ["CMD", "wget", "http://127.0.0.1:3003/health/ready"]

# Only the volumes`,
      ),
    );
    assert.equal(
      all[IMAGES],
      `${FILES[IMAGES]}
  example-worker-migrate:
    image: \${IMAGE_PREFIX}-example-worker:\${IMAGE_VERSION}

  example-worker:
    image: \${IMAGE_PREFIX}-example-worker:\${IMAGE_VERSION}
`,
    );
  });

  it("copies no marks of the setup script", async () => {
    const { all, app } = await generate(["--name", "example", "--heartbeat"]);

    assert.doesNotMatch(Object.values(app).join("\n"), /setup:/);
    assert.equal(all[COMPOSE]!.match(/setup:/g)?.length, 2);
  });

  it("works without the files of Compose", async () => {
    const { app } = await generate(["--name", "example"], without("infra/"));

    assert.ok(app["package.json"]);
  });

  for (const [args, message, files] of [
    [["--name", "Example"], /kebab-case/],
    [["--name", "../api"], /kebab-case/],
    [["--name", "example-worker"], /leave out "worker"/],
    [["--name", "worker"], /leave out "worker"/],
    [["--name", "a".repeat(41)], /at most 40/],
    [["--name", "mail"], /apps\/mail-worker already exists/],
    [["--heartbeat"], /Without a terminal, give --name/],
    [["--name", "example", "--port", "1"], /--port/],
    [
      ["--name", "example", "--heartbeat"],
      /no longer has the heartbeat/,
      without("contexts/heartbeat"),
    ],
    [["--name", "example"], /no apps\/worker/, without("apps/worker/")],
    [
      ["--name", "example"],
      /has no service worker-migrate/,
      { ...FILES, [COMPOSE]: "services:\n  worker:\n    image: a\n" },
    ],
    [
      ["--name", "example"],
      /already has a service example-worker/,
      { ...FILES, [IMAGES]: "services:\n  example-worker:\n    image: a\n" },
    ],
  ] as [string[], RegExp, Record<string, string>?][]) {
    it(`refuses ${args.join(" ")} with ${message}, and writes nothing`, async () => {
      const { root, options, installs } = cli({}, files);
      const before = snapshot(root);

      await assert.rejects(runWorkerCli(args, options), message);

      assert.deepEqual(snapshot(root), before);
      assert.equal(installs(), 0);
    });
  }

  it("says when a worker is worth it, and then asks", async () => {
    const asked: string[] = [];
    const { root, logged, options } = cli({
      isTTY: true,
      prompter: {
        ...noQuestions,
        input: async (message, check) => {
          assert.match(logged[0]!, /usually a new\ncontext/);
          asked.push(message);
          assert.match(String(check("mail")), /already exists/);
          assert.equal(check("example"), true);
          return "example";
        },
        confirm: async (message) => {
          asked.push(message);
          return true;
        },
      },
    });

    await runWorkerCli([], options);

    assert.equal(asked.length, 2);
    assert.match(
      snapshot(root)["apps/example-worker/src/contexts/contexts.module.ts"]!,
      /HeartbeatModule/,
    );
  });

  it("does not offer an example that was removed", async () => {
    const { root, options } = cli(
      {
        isTTY: true,
        prompter: { ...noQuestions, input: async () => "example" },
      },
      without("contexts/heartbeat"),
    );

    await runWorkerCli([], options);

    assert.ok(snapshot(root)["apps/example-worker/package.json"]);
  });

  it("prints the help and writes nothing", async () => {
    const { root, logged, options } = cli();
    const before = snapshot(root);

    await runWorkerCli(["--help"], options);

    assert.deepEqual(logged, [HELP]);
    assert.deepEqual(snapshot(root), before);
  });

  it("says that the install failed, once the worker is written", async () => {
    const { root, options } = cli({ install: () => false });

    await assert.rejects(
      runWorkerCli(["--name", "example"], options),
      /run "pnpm install"/,
    );

    assert.ok(snapshot(root)["apps/example-worker/package.json"]);
  });
});
