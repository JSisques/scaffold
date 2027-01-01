import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { runCli, type ICli } from "./cli.ts";
import type { IPrompter } from "./input/prompts.ts";
import { FILES, fixture, snapshot } from "./testing/fixture.ts";

const args = (changes: Record<string, string> = {}) =>
  Object.entries({
    context: "billing",
    entity: "invoice",
    plural: "invoices",
    field: "title:string:max=10",
    operations: "create,search",
    transports: "rest,trpc",
    ...changes,
  }).flatMap(([name, value]) => [`--${name}`, value]);

const noQuestions = new Proxy({} as IPrompter, {
  get: () => () => assert.fail("it asked a question"),
});

function cli(changes: Partial<ICli> = {}) {
  const root = fixture();
  const logged: string[] = [];
  const scripts: string[] = [];
  return {
    root,
    logged,
    scripts,
    options: {
      root,
      prompter: noQuestions,
      isTTY: false,
      log: (message: string) => void logged.push(message),
      run: (script: string) => {
        scripts.push(script);
        return true;
      },
      ...changes,
    },
  };
}

describe("runCli", () => {
  it("writes the context without a question or a terminal", async () => {
    const { root, logged, scripts, options } = cli();

    await runCli(args(), options);

    const files = snapshot(root);
    assert.ok(files["apps/api/src/contexts/billing/billing.module.ts"]);
    assert.ok(files["apps/api/test/billing-rest.e2e-spec.ts"]);
    assert.match(
      files["apps/api/src/contexts/contexts.module.ts"]!,
      /BillingModule,/,
    );
    assert.match(
      files["apps/api/test/fake-provider.ts"]!,
      /invoices\.read invoices\.write/,
    );
    const web = ([path]: [string, string]) => path.startsWith("apps/web/");
    assert.deepEqual(
      Object.entries(files).filter(web),
      Object.entries(FILES).filter(web).sort(),
    );
    assert.deepEqual(scripts, ["openapi"]);
    assert.match(logged.join("\n"), /db:migration:create/);
    rmSync(root, { recursive: true });
  });

  it("generates without a transport when none is given", async () => {
    const { root, scripts, options } = cli();

    await runCli(args().slice(0, -2), options);

    assert.ok(
      !Object.keys(snapshot(root)).some((path) =>
        path.includes("billing/transport"),
      ),
    );
    assert.deepEqual(scripts, []);
    rmSync(root, { recursive: true });
  });

  for (const [what, argv, reason] of [
    [
      "a missing argument",
      ["--context", "billing"],
      /Missing: --entity, --plural, --field, --operations/,
    ],
    ["an invalid name", args({ context: "Billing" }), /kebab-case/],
    ["a context that exists", args({ context: "notes" }), /already exists/],
    [
      "a web client without its transport",
      args({ web: "graphql" }),
      /needs that transport/,
    ],
  ] as const) {
    it(`writes nothing with ${what}`, async () => {
      const { root, scripts, options } = cli();
      const before = snapshot(root);

      await assert.rejects(runCli([...argv], options), reason);

      assert.deepEqual(snapshot(root), before);
      assert.deepEqual(scripts, []);
      rmSync(root, { recursive: true });
    });
  }

  it("writes the web app and its browser test with a web client", async () => {
    const { root, logged, options } = cli();

    await runCli(args({ web: "rest" }), options);

    const files = snapshot(root);
    const dir = "apps/web/src/contexts/billing";
    assert.ok(files[`${dir}/screens/invoice-list/invoice-list.screen.tsx`]);
    assert.ok(files[`${dir}/api/rest/invoice/invoice.rest.ts`]);
    assert.ok(
      !Object.keys(files).some((path) => path.includes("api/trpc/inv")),
    );
    assert.ok(files["apps/e2e/tests/billing.spec.ts"]);
    assert.match(files["apps/web/src/app.tsx"]!, /path="invoices"/);
    assert.match(files["apps/web/src/i18n.ts"]!, /billing: billingEs/);
    assert.match(logged.join("\n"), /i18n\/es\.json/);
    rmSync(root, { recursive: true });
  });

  it("writes no browser test without apps/e2e", async () => {
    const { root, options } = cli();
    rmSync(join(root, "apps/e2e"), { recursive: true });

    await runCli(args({ web: "trpc" }), options);

    assert.ok(
      !Object.keys(snapshot(root)).some((path) => path.startsWith("apps/e2e/")),
    );
    rmSync(root, { recursive: true });
  });

  it("does not offer a web client that was removed", async () => {
    const offered: (readonly string[])[] = [];
    const { root, options } = cli({
      isTTY: true,
      prompter: {
        input: async () => "invoices",
        select: async (_, choices) => {
          offered.push(choices);
          return "none";
        },
        checkbox: async () => ["rest", "trpc"],
        confirm: async () => false,
      },
    });
    rmSync(join(root, "apps/web/src/core/dependencies/trpc-client.ts"));

    // Without one of the required ones, it asks the rest too.
    const given = args()
      .slice(0, -2)
      .filter((value) => !["--plural", "invoices"].includes(value));
    await runCli(given, options);

    assert.deepEqual(offered, [["none", "rest"]]);
    rmSync(root, { recursive: true });
  });

  it("says which document to write when its script fails", async () => {
    const { root, options } = cli({ run: () => false });

    await assert.rejects(runCli(args(), options), /pnpm run openapi/);
    rmSync(root, { recursive: true });
  });

  it("prints the help and writes nothing", async () => {
    const { root, logged, options } = cli();
    const before = snapshot(root);

    await runCli(["--help"], options);

    assert.match(logged.join(""), /pnpm gen:context/);
    assert.deepEqual(snapshot(root), before);
    rmSync(root, { recursive: true });
  });

  it("leaves out of the help what was removed", async () => {
    const { root, logged, options } = cli();
    rmSync(join(root, "apps/api/src/core/graphql"), { recursive: true });
    rmSync(join(root, "apps/web"), { recursive: true });

    await runCli(["--help"], options);

    assert.match(logged.join(""), /--transports a,b +rest, mcp, trpc\./);
    assert.doesNotMatch(logged.join(""), /graphql|--web/);
    rmSync(root, { recursive: true });
  });

  it("asks only for what was not given", async () => {
    const asked: string[] = [];
    const answer =
      <T>(value: T) =>
      async (message: string) => {
        asked.push(message);
        return value;
      };
    const { root, options } = cli({
      isTTY: true,
      prompter: {
        input: answer("invoices"),
        select: answer("none"),
        checkbox: answer(["rest"]),
        confirm: answer(false),
      },
    });
    const given = args().filter(
      (value) =>
        !["--plural", "invoices", "--transports", "rest,trpc"].includes(value),
    );

    await runCli(given, options);

    assert.deepEqual(asked, [
      "Name of the entity, in plural",
      "Transports",
      "Client of the web app",
    ]);
    assert.ok(
      snapshot(root)["apps/api/src/contexts/billing/billing.module.ts"],
    );
    rmSync(root, { recursive: true });
  });
});
