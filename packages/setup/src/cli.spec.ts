import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type IHost, runSetup } from "./cli.ts";
import type { Files } from "./plan.ts";
import { STATE } from "./plan.ts";
import type { IPrompter } from "./prompts.ts";
import { readFiles } from "./repository.ts";

const repository = readFiles(
  fileURLToPath(new URL("../../..", import.meta.url)),
);

const noQuestions = new Proxy({} as IPrompter, {
  get: () => () => assert.fail("it asked something"),
});

/** Runs it on this repository, in memory. */
async function run(argv: string[], host: Partial<IHost> = {}) {
  const ran: string[] = [];
  const logged: string[] = [];
  let after: Files | undefined;
  const error = await runSetup(argv, {
    prompter: noQuestions,
    isTTY: false,
    log: (message) => logged.push(message),
    changes: () => [],
    read: () => repository,
    write: (_, files) => {
      after = files;
    },
    pnpm: (...args) => {
      ran.push(args.join(" "));
      return true;
    },
    ...host,
  }).then(
    () => undefined,
    (reason: Error) => reason.message,
  );
  return { error, after, ran, logged: logged.join("\n") };
}

const json = (files: Files | undefined, path: string) =>
  JSON.parse(files!.get(path)!) as Record<string, never>;

const ALL = [
  ["--name", "my-shop"],
  ["--apps", "api,worker,web"],
  ["--transports", "rest,graphql,mcp,trpc,grpc"],
  ["--web-client", "trpc"],
  ["--notes", "--heartbeat", "--jobs", "--events", "--kubernetes"],
].flat();
const SMALL = ["--name", "my-shop", "--apps", "api", "--transports", "rest"];

describe("pnpm run setup", () => {
  it("names the project, and starts its releases", async () => {
    const { error, after } = await run(
      [...SMALL, "--description", "Sells $& things"],
      {
        read: () =>
          new Map([
            ...repository,
            ["CHANGELOG.md", "# Changelog"],
            [".release-please-manifest.json", '{ ".": "1.2.3" }'],
            [
              "apps/api/package.json",
              repository
                .get("apps/api/package.json")!
                .replace('"0.0.0"', '"1.2.3"'),
            ],
          ]),
      },
    );

    assert.equal(error, undefined);
    const manifest = json(after, "package.json");
    assert.equal(manifest["name"], "my-shop");
    assert.equal(manifest["description"], "Sells $& things");
    assert.match(after!.get("README.md")!, /^# my-shop\n\nSells \$& things\n/);
    assert.match(
      after!.get("apps/api/docker-compose.yml")!,
      /name: my-shop-api/,
    );
    assert.ok(
      after!.has(
        "apps/api/src/core/database/migrations/.snapshot-my-shop.json",
      ),
    );
    assert.equal(json(after, "apps/api/package.json")["version"], "0.0.0");
    assert.deepEqual(json(after, ".release-please-manifest.json"), {
      ".": "0.0.0",
    });
    assert.equal(after!.has("CHANGELOG.md"), false);
  });

  it("installs, writes the generated files and checks, in order", async () => {
    const all = await run(ALL);
    const small = await run(["--name", "my-shop", "--apps", "worker"]);

    assert.deepEqual(all.ran, [
      "install --no-frozen-lockfile",
      "run openapi",
      "run graphql",
      "run proto",
      "run check",
      "run test",
    ]);
    assert.deepEqual(small.ran, [
      "install --no-frozen-lockfile",
      "run check",
      "run test",
    ]);
    assert.match(all.logged, /The project is ready/);
  });

  it("stops at the first command that fails, and says which", async () => {
    const { error, logged } = await run(ALL, {
      pnpm: (...args) => args[1] !== "check",
    });

    assert.equal(error, 'The files are written, but "pnpm run check" failed');
    assert.equal(logged, "");
  });

  it("gives the hooks of the web app the client that stays", async () => {
    const { after } = await run(ALL);
    const hook = after!.get(
      "apps/web/src/contexts/notes/hooks/use-note-list/use-note-list.hook.ts",
    )!;

    assert.match(
      hook,
      /from "@\/contexts\/notes\/api\/trpc\/note\/note\.trpc"/,
    );
  });

  it("removes itself, or stays to remove more", async () => {
    const gone = await run(ALL);
    assert.ok(
      ![...gone.after!.keys()].some((path) =>
        path.startsWith("packages/setup/"),
      ),
    );
    assert.doesNotMatch(gone.after!.get("package.json")!, /packages\/setup/);

    const kept = await run([...ALL, "--setup"]);
    assert.deepEqual(Object.keys(json(kept.after, STATE)), [
      "name",
      "used",
      "parts",
    ]);
    const again = await run([...SMALL, "--setup"], { read: () => kept.after! });
    assert.equal(again.error, undefined);
    assert.equal(again.after!.has("apps/web/package.json"), false);
    assert.equal(json(again.after, "package.json")["name"], "my-shop");

    const back = await run(ALL, { read: () => again.after! });
    assert.match(back.error!, /it was already removed/);
    const other = await run(["--name", "other", "--apps", "api"], {
      read: () => kept.after!,
    });
    assert.equal(other.error, "The project is already called my-shop");
  });

  it("refuses wrong answers before it writes", async () => {
    const api = ["--name", "a", "--apps", "api"];
    for (const [argv, message] of [
      [
        ["--name", "My Shop", "--apps", "worker"],
        /Wrong name "My Shop": write it in kebab-case/,
      ],
      [
        ["--name", "a".repeat(41), "--apps", "worker"],
        /use at most 40 characters/,
      ],
      [["--name", "true", "--apps", "worker"], /choose another/],
      [
        ["--name", "a", "--apps", "worker", "--description", "a\nb"],
        /in one line/,
      ],
      [
        ["--name", "a", "--apps", "other"],
        /Wrong --apps "other": use api, worker, web/,
      ],
      [["--name", "a", "--apps", "web"], /keep the api, the worker, or both/],
      [["--name", "a", "--apps", "worker,web"], /the web app needs the api/],
      [api, /the api needs one/],
      [[...api, "--transports", "grpc"], /gRPC needs the notes example/],
      [[...api, "--transports", "rest", "--heartbeat"], /it needs the worker/],
      [[...api, "--transports", "rest", "--notes", "--jobs"], /Wrong jobs/],
      [
        ["--name", "a", "--apps", "api,web", "--transports", "rest"],
        /choose one/,
      ],
      [
        [
          "--name",
          "a",
          "--apps",
          "api,web",
          "--transports",
          "rest",
          "--web-client",
          "trpc",
        ],
        /the api has no trpc/,
      ],
      [["--nope"], /nope/],
      [["--name", "a"], /Without a terminal, give --name and --apps/],
    ] as const) {
      const { error, after, ran } = await run([...argv]);
      assert.match(error ?? "", message);
      assert.equal(after, undefined);
      assert.deepEqual(ran, []);
    }
  });

  it("refuses what it would ignore", async () => {
    const web = [
      "--name",
      "a",
      "--apps",
      "api,web",
      "--transports",
      "rest,trpc",
    ];
    const kept = await run([...SMALL, "--setup"]);
    for (const [argv, files, message] of [
      [[...web, "--web-client", "rest,trpc"], repository, /keeps only one/],
      [[...SMALL, "--name", "other"], repository, /--name is given 2 times/],
      [[...SMALL, "--description", "New"], kept.after!, /already has its desc/],
    ] as const) {
      const { error, after } = await run([...argv], { read: () => files });
      assert.match(error ?? "", message);
      assert.equal(after, undefined);
    }
  });

  it("leaves the same in two runs as in one", async () => {
    const kept = await run([...ALL, "--setup"]);
    for (const argv of [SMALL, ["--name", "my-shop", "--apps", "worker"]]) {
      const twice = await run(argv, { read: () => kept.after! });
      const once = await run(argv);
      assert.deepEqual([...twice.after!.keys()], [...once.after!.keys()]);
      for (const [path, content] of once.after!) {
        assert.equal(twice.after!.get(path), content, path);
      }
    }
  });

  it("refuses to run with changes that are not committed", async () => {
    const { error, after } = await run(ALL, {
      changes: () => [" M README.md"],
    });

    assert.match(
      error!,
      /Commit or discard your changes first.*\n M README\.md/,
    );
    assert.equal(after, undefined);
  });

  it("asks only what the other answers allow", async () => {
    const asked: string[] = [];
    const { error, after } = await run([], {
      isTTY: true,
      prompter: {
        input: async (message, validate) => {
          asked.push(message);
          const answer = /Name/.test(message) ? "my-shop" : "A shop";
          assert.equal(validate(answer), true);
          assert.notEqual(validate("Wrong\n"), true);
          return answer;
        },
        checkbox: async (message, choices) => {
          asked.push(message);
          return choices.filter((choice) =>
            /^(api|web|trpc|mcp)$/.test(choice),
          );
        },
        select: async (message, choices) => {
          asked.push(`${message}: ${choices.join()}`);
          return choices[0]!;
        },
        confirm: async (message) => {
          asked.push(message);
          return false;
        },
      },
    });

    assert.equal(error, undefined);
    assert.deepEqual(asked, [
      "Name of the project",
      "Description, in one line",
      "Apps (at least the api or the worker; the web app needs the api)",
      "Transports of the api (gRPC needs the notes example)",
      "Client of the web app: trpc",
      "Keep the notes example?",
      "Keep the integration events (outbox and consumer)? The api then needs Redis",
      "Keep the Kubernetes manifests?",
      "Keep this setup script?",
    ]);
    assert.ok(after!.has("apps/web/package.json"));
    assert.equal(after!.has("apps/worker/package.json"), false);
  });
});
