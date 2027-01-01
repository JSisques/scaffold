// What the script leaves of this repository, with every combination of answers.
import assert from "node:assert/strict";
import { dirname, join } from "node:path/posix";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { combinations, type IAnswers, partsOf } from "./answers.ts";
import { evaluate, hasOf } from "./parts.ts";
import { type Files, type IState, plan, STATE } from "./plan.ts";
import { readFiles } from "./repository.ts";

const repository = readFiles(
  fileURLToPath(new URL("../../..", import.meta.url)),
);
const state = JSON.parse(repository.get(STATE)!) as IState;

/** What only has a place in the repository with one of these parts. */
const NAMES: [keptBy: string, names: RegExp][] = [
  ["graphql", /graphi?ql|apollo/i],
  ["mcp", /\bmcp\b|McpModule|modelcontextprotocol/i],
  ["trpc", /trpc/i],
  ["grpc", /grpc|50051|\.proto\b/i],
  ["versioned", /(?<!notes)\/v1\/(notes|auth)|swagger|openapi/i],
  ["rest", /transport\/rest/],
  ["jobs", /note-?reports?\b/i],
  [
    "events",
    /outbox|inbox|integration[ -]event|MessagingModule|ActivityModule/i,
  ],
  ["notes", /\/notes\b|notes\.(read|write)|\bNote[A-Z]\w+/],
  ["heartbeat", /heartbeat/i],
  ["kubernetes", /kubernetes|kubectl|kind\.sigs/i],
  ["redis", /redis|bullmq/i],
  ["web", /@repo\/(web|e2e)|apps\/(web|e2e)|AUTH_CLIENT_ID|AUTH_REDIRECT_URI/],
  ["worker", /@repo\/worker|apps\/worker/],
  ["api", /@repo\/api|apps\/api/],
  ["contracts", /@repo\/contracts|packages\/contracts/],
  ["setup", /pnpm run setup|packages\/setup/],
  ["template", /scaffold/i],
];

/** They know every transport, and offer the ones that they find. */
const IGNORED =
  /^packages\/(context-generator\/src|eslint-config|setup)\/|^LICENSE$/;

/** The commands that the script runs write them again. */
const WRITTEN = /(openapi\.json|schema\.graphql|\.types\.ts)$|\/generated\//;

const IMPORT = /(?:from|import)\s+"([^"]+)"/g;

const memoize = <T>(compute: (text: string) => T) => {
  const known = new Map<string, T>();
  return (text: string): T => {
    if (!known.has(text)) known.set(text, compute(text));
    return known.get(text)!;
  };
};

const importsOf = memoize((content) =>
  [...content.matchAll(IMPORT)].map(([, from]) => from!),
);
const namesIn = memoize((content) =>
  NAMES.filter(([, names]) =>
    // The marks that stay for another run.
    names.test(content.replace(/setup:if [\w&|-]+/g, "")),
  ).map(([keptBy]) => keptBy),
);

function unresolved(files: Files): string[] {
  return [...files].flatMap(([path, content]) => {
    const [, app] =
      /^((?:apps|packages)\/[^/]+)\/.*\.(?:ts|tsx|mts)$/.exec(path) ?? [];
    if (app === undefined || IGNORED.test(path)) return [];
    const manifest = files.get(`${app}/package.json`) ?? "";
    return importsOf(content)
      .filter((from) => {
        if (/^(node:|virtual:)/.test(from)) return false;
        if (!/^(\.|@\/)/.test(from)) {
          const name = from.split("/").slice(0, from.startsWith("@") ? 2 : 1);
          return !manifest.includes(`"${name.join("/")}"`);
        }
        const target = from.startsWith("@/")
          ? join(app, "src", from.slice(2))
          : join(dirname(path), from);
        return !["", ".ts", ".tsx", "/index.ts"].some((end) =>
          files.has(target.replace(/\.js$/, ".ts") + end),
        );
      })
      .map((from) => `${path} imports ${from}`);
  });
}

const LINK = /\]\(([^)\s:]+)\)/g;

const linksOf = memoize((content) =>
  [...content.matchAll(LINK)].map(([, to]) => to!),
);
/** As GitHub writes them. */
const anchorsOf = memoize((content) =>
  [...content.matchAll(/^#+ (.+)$/gm)].map(([, heading]) =>
    heading!
      .toLowerCase()
      .replace(/<!--.*?-->/g, "")
      .trim()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .replaceAll(" ", "-"),
  ),
);

/** The links of the documents to what is not there. */
function brokenLinks(files: Files): string[] {
  const folders = new Set([...files.keys()].map((path) => dirname(path)));
  return [...files].flatMap(([path, content]) =>
    !path.endsWith(".md")
      ? []
      : linksOf(content)
          .filter((to) => {
            const [file = "", anchor] = to.split("#");
            const target = file === "" ? path : join(dirname(path), file);
            const text = files.get(target);
            if (text === undefined) {
              return !folders.has(target.replace(/\/$/, ""));
            }
            return anchor !== undefined && !anchorsOf(text).includes(anchor);
          })
          .map((to) => `${path} links to ${to}`),
  );
}

function leftovers(
  files: Files,
  answers: Omit<IAnswers, "name" | "description">,
): string[] {
  const has = hasOf(partsOf(answers));
  const gone = new Set(
    NAMES.filter(([keptBy]) => !evaluate(keptBy, has)).map(([name]) => name),
  );
  return [...files].flatMap(([path, content]) =>
    IGNORED.test(path) || WRITTEN.test(path)
      ? []
      : [...namesIn(path), ...namesIn(content)]
          .filter((name) => gone.has(name))
          .map((name) => `${path} still has ${name}`),
  );
}

const label = ({
  apps,
  transports,
  webClient,
  extras,
}: Omit<IAnswers, "name" | "description">) =>
  [apps, transports, webClient ?? "-", extras].join(" / ");

describe("The repository after the setup", () => {
  it("imports only what is there, and names nothing that is gone", () => {
    const problems = new Map<string, string>();
    let count = 0;
    for (const answers of combinations()) {
      // Neither depends on the rest: both or none is enough.
      const { extras } = answers;
      if (extras.includes("kubernetes") !== extras.includes("setup")) continue;
      count++;
      const files = plan(repository, state, {
        ...answers,
        name: "my-project",
        description: "A project",
      });
      for (const problem of [
        ...unresolved(files),
        ...brokenLinks(files),
        ...leftovers(files, answers),
      ]) {
        if (!problems.has(problem)) problems.set(problem, label(answers));
      }
    }

    assert.ok(count > 100);
    assert.equal(
      [...problems].map((problem) => problem.join(" <- ")).join("\n"),
      "",
    );
  });
});
