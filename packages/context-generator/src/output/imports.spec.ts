import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  declaredSymbols,
  importAll,
  specifier,
  stripNonCode,
  withImports,
} from "./imports.ts";

const SOURCE = "apps/api/src/contexts/a";

describe("stripNonCode", () => {
  it("removes comments, strings and regular expressions", () => {
    const code = stripNonCode(
      `// One\n/* Two */ const a = "Three" + 'Four' + /"Five/ + \`Six \${seven} Eight \${\`\${nine}\`}\`;`,
    );

    for (const word of [
      "One",
      "Two",
      "Three",
      "Four",
      "Five",
      "Six",
      "Eight",
    ]) {
      assert.ok(!code.includes(word), word);
    }
    assert.ok(code.includes("seven") && code.includes("nine"));
  });

  it("keeps the code after a division", () => {
    assert.ok(stripNonCode("a = b / c; Keep()").includes("Keep"));
  });
});

describe("specifier", () => {
  it("is ./ in the same folder, @/ in another and relative from a test", () => {
    const from = `${SOURCE}/application/x/x.handler.ts`;

    assert.equal(
      specifier(from, `${SOURCE}/application/x/x.command`),
      "./x.command",
    );
    assert.equal(
      specifier(from, `${SOURCE}/domain/y`),
      "@/contexts/a/domain/y",
    );
    assert.equal(specifier(from, "zod"), "zod");
    assert.equal(
      specifier("apps/api/test/a.e2e-spec.ts", `${SOURCE}/domain/y`),
      "../src/contexts/a/domain/y",
    );
    assert.equal(
      specifier("apps/api/test/a.e2e-spec.ts", "apps/api/test/start-app"),
      "./start-app",
    );
  });
});

describe("withImports", () => {
  const table = {
    Used: { module: "pkg", type: false },
    Shape: { module: "pkg", type: true },
    Unused: { module: "pkg", type: false },
    Local: { module: `${SOURCE}/local`, type: false },
    spread: { module: "other", type: false },
  };
  const content = (body: string, types?: string[]) =>
    withImports({ path: `${SOURCE}/file.ts`, body, types }, table);

  it("imports only what the code reads, types with type", () => {
    assert.equal(
      content("// Unused\nconst a: Shape = new Used(Local, 'Unused');\n"),
      `// Unused
import { Used, type Shape } from "pkg";
import { Local } from "./local";

const a: Shape = new Used(Local, 'Unused');
`,
    );
    assert.equal(
      content("let a: Used;\n", ["Used"]),
      'import type { Used } from "pkg";\n\nlet a: Used;\n',
    );
  });

  it("ignores members, keys and what the file declares", () => {
    const body = "a.Used({ Unused: 1, Shape?: 2 });\n";

    assert.equal(content(body), body);
    assert.equal(
      withImports({ path: `${SOURCE}/local.ts`, body: "Local;\n" }, table),
      "Local;\n",
    );
  });

  it("imports no name that the file declares itself", () => {
    const body = "export function Used() {}\nUsed.of = 1;\n";

    assert.equal(content(body), body);
  });

  it("reads a spread", () => {
    assert.match(content("[...spread];\n"), /import \{ spread \}/);
  });
});

describe("withImports in TSX", () => {
  const table = {
    Field: { module: "ui", type: false },
    render: { module: "testing", type: false },
    screen: { module: "testing", type: false },
    register: { module: "other", type: false },
    userEvent: { module: "user-event", type: false, default: true },
  };
  const content = (body: string) =>
    withImports({ path: `${SOURCE}/file.tsx`, body }, table);

  it("imports the tags, and not the names of the attributes", () => {
    assert.equal(
      content('<Field render={<x />} screen="a">{a}</Field>;\n'),
      'import { Field } from "ui";\n\n<Field render={<x />} screen="a">{a}</Field>;\n',
    );
  });

  it("reads the code after a self-closing tag that ends in a brace", () => {
    assert.match(
      content("<input {...register()} />;\nconst a = <Field />;\n"),
      /import \{ Field \} from "ui";/,
    );
  });

  it("writes a default import", () => {
    assert.equal(
      content("userEvent.setup();\n"),
      'import userEvent from "user-event";\n\nuserEvent.setup();\n',
    );
  });
});

describe("importAll", () => {
  it("reads the symbols that the files declare", () => {
    assert.deepEqual(
      declaredSymbols([
        { path: "a.ts", body: "export interface IA {}\nexport class B {}\n" },
      ]),
      { IA: { module: "a", type: true }, B: { module: "a", type: false } },
    );
  });

  it("takes no name of a story or a spec, which nothing imports", () => {
    assert.deepEqual(
      declaredSymbols([
        { path: "a.stories.tsx", body: "export function Empty() {}\n" },
        { path: "a.spec.ts", body: "export const b = 1;\n" },
      ]),
      {},
    );
  });

  it("takes the name of its own transport, and its own meaning", () => {
    const schema = (transport: string) => ({
      path: `${SOURCE}/transport/${transport}/schemas/s.schema.ts`,
      body: "export const schema = 1;\n",
    });
    const user = (transport: string) => ({
      path: `${SOURCE}/transport/${transport}/tools/t.ts`,
      body: "schema(Query);\n",
    });

    const [, , mcp, trpc] = importAll(
      [schema("mcp"), schema("trpc"), user("mcp"), user("trpc")],
      { Query: { module: "kit", type: false } },
      { trpc: { Query: { module: "nest", type: false } } },
    );

    assert.match(mcp!.content, /from "kit";[\s\S]*transport\/mcp\/schemas/);
    assert.match(trpc!.content, /from "nest";[\s\S]*transport\/trpc\/schemas/);
  });
});
