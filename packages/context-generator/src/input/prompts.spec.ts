import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IAnswers } from "../model/model.ts";
import { ask, type IPrompter } from "./prompts.ts";
import type { IRepository } from "./repository.ts";

const repository: IRepository = {
  transports: ["rest", "mcp", "trpc"],
  webClients: ["rest", "trpc"],
  e2e: true,
  textKeys: [],
  contexts: ["notes"],
  entities: ["note"],
  routes: ["notes"],
};

/** Answers in order. A text that its question refuses is an error. */
function prompterWith(answers: unknown[]) {
  const asked: string[] = [];
  const offered: Record<string, readonly string[]> = {};
  const next = (message: string) => {
    asked.push(message);
    return answers.shift();
  };
  const prompter: IPrompter = {
    input: async (message, check) => {
      const value = next(message) as string;
      const result = check(value);
      if (result !== true) throw new Error(`${message}: ${result}`);
      return value;
    },
    select: async (message, choices) => {
      offered[message] = choices;
      return next(message) as string;
    },
    checkbox: async (message, choices) => {
      offered[message] = choices;
      return next(message) as string[];
    },
    confirm: async (message) => next(message) as boolean,
  };
  return { prompter, asked, offered };
}

const given: IAnswers = {
  context: "billing",
  entity: "invoice",
  plural: "invoices",
  fields: [{ name: "title", type: "string", optional: false }],
  operations: ["search"],
  transports: ["mcp", "trpc"],
};

describe("ask", () => {
  it("asks everything that was not given", async () => {
    const { prompter } = prompterWith([
      ...["billing", "invoice", "invoices"],
      ...["title", "string", true, "1", "  "],
      ...[true, "paid", "boolean", false, false],
      ...[["search"], ["rest"], "rest"],
    ]);

    assert.deepEqual(await ask({}, repository, prompter), {
      ...given,
      fields: [
        // A limit of spaces is no limit, not a 0.
        { name: "title", type: "string", optional: true, min: 1 },
        { name: "paid", type: "boolean", optional: false },
      ],
      transports: ["rest"],
      web: "rest",
    });
  });

  it("offers for the web app only the clients of the chosen transports", async () => {
    const { prompter, asked, offered } = prompterWith(["none"]);

    assert.deepEqual(await ask(given, repository, prompter), given);
    assert.deepEqual(asked, ["Client of the web app"]);
    assert.deepEqual(offered["Client of the web app"], ["none", "trpc"]);
  });

  it("does not offer the web app without the search or without a client", async () => {
    for (const answers of [
      { ...given, operations: ["create"] },
      { ...given, transports: ["mcp"] },
    ]) {
      const { prompter, asked } = prompterWith([]);

      await ask(answers, repository, prompter);
      assert.deepEqual(asked, []);
    }
  });

  it("asks again for a field whose limits make no sense", async () => {
    const { prompter } = prompterWith([
      ...["units", "integer", false, "5", "1"],
      ...["units", "integer", false, "1", "5"],
      false,
      "none",
    ]);

    const { fields } = await ask(
      { ...given, fields: undefined },
      repository,
      prompter,
    );
    assert.deepEqual(fields, [
      { name: "units", type: "integer", optional: false, min: 1, max: 5 },
    ]);
  });

  for (const [what, taken] of [
    ["context", "notes"],
    ["entity", "note"],
    ["plural", "notes"],
  ] as const) {
    it(`refuses at once a taken ${what}`, async () => {
      const { prompter } = prompterWith([taken]);

      await assert.rejects(
        ask({ ...given, [what]: undefined }, repository, prompter),
        /already/,
      );
    });
  }
});
