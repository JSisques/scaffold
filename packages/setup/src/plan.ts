import { type IAnswers, partsOf } from "./answers.ts";
import { SetupError } from "./error.ts";
import { removeUnusedImports } from "./imports.ts";
import { applyMarkers } from "./markers.ts";
import { evaluate, type Has, hasOf, type Part, WEB_CLIENTS } from "./parts.ts";
import { KEYS, PATHS, SERVICES, TABLES, TEXTS, VARIABLES } from "./removals.ts";

/** The content of each text file of the repository, by its path. */
export type Files = ReadonlyMap<string, string>;

/** What the project has, in `setup.json`. */
export interface IState {
  name: string;
  /** Whether it already ran: it then only removes. */
  used: boolean;
  parts: Part[];
}

export const STATE = "packages/setup/setup.json";
/** Here the marks are the subject, not marks. */
const UNMARKED = ["packages/setup/", "packages/context-generator/src/"];

const isIn = (path: string, folder: string) =>
  path === folder || path.startsWith(`${folder}/`);

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** The keys of an object, such as `dependencies > graphql`. */
function removeKeys(
  path: string,
  content: string,
  keys: string[],
  isFirst: boolean,
): string {
  const json = JSON.parse(content) as Record<string, unknown>;
  for (const key of keys) {
    const steps = key.split(" > ");
    const last = steps.pop()!;
    const parent = steps.reduce<Record<string, unknown> | undefined>(
      (value, step) => value?.[step] as Record<string, unknown> | undefined,
      json,
    );
    if (parent === undefined || !Object.hasOwn(parent, last)) {
      if (isFirst) throw new SetupError(`${path} has no ${key}`);
      continue;
    }
    delete parent[last];
  }
  return toJson(json);
}

function removeTables(content: string, tables: string[]): string {
  const snapshot = JSON.parse(content) as { tables: { name: string }[] };
  snapshot.tables = snapshot.tables.filter(
    ({ name }) => !tables.includes(name),
  );
  return toJson(snapshot);
}

/**
 * Removes from an example of the environment the blocks whose variables are all
 * gone, and from the others the lines of the ones that are. A variable can be
 * commented.
 */
export function removeVariables(
  content: string,
  has: Has,
  keptBy: Record<string, string>,
): string {
  const isGone = (line: string) => {
    const name = /^#?\s*([A-Z][A-Z0-9_]*)=/.exec(line)?.[1];
    if (name === undefined) return undefined;
    return keptBy[name] !== undefined && !evaluate(keptBy[name], has);
  };
  return content
    .split(/\n{2,}/)
    .filter((block) => {
      const variables = block
        .split("\n")
        .map(isGone)
        .filter((gone) => gone !== undefined);
      return variables.length === 0 || variables.includes(false);
    })
    .map((block) =>
      block
        .split("\n")
        .filter((line) => isGone(line) !== true)
        .join("\n"),
    )
    .join("\n\n")
    .trimEnd()
    .concat("\n");
}

/** Copies a service of a compose file, and its volume, to the start of another. */
export function copyService(from: string, to: string, name: string): string {
  const service = new RegExp(`^  ${name}:\\n(?:(?: {3,}.*)?\\n)*`, "m").exec(
    from,
  )?.[0];
  if (service === undefined) throw new SetupError(`There is no ${name}`);
  const volume = `${name}-data`;
  return [
    to.replace(/^services:\n/m, () => `services:\n${service.trimEnd()}\n\n`),
    ...(service.includes(`- ${volume}:`) ? [`volumes:\n  ${volume}:\n`] : []),
  ].join("");
}

const title = (name: string) =>
  name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

/** The name, the description and the start of a history of releases. */
function start(
  files: Files,
  { name: old }: IState,
  { name, description }: IAnswers,
): Map<string, string> {
  const result = new Map<string, string>();
  const rename = (text: string) =>
    text.replaceAll(old, name).replaceAll(title(old), title(name));
  for (const [path, content] of files) {
    if (/(^|\/)CHANGELOG\.md$/.test(path)) continue;
    let text = rename(content);
    if (path === "README.md") {
      const introduction = description === "" ? "" : `\n${description}\n`;
      text = text.replace(/^# .*\n/, () => `# ${name}\n${introduction}`);
    }
    if (path === ".release-please-manifest.json") {
      text = toJson({ ".": "0.0.0" });
    }
    if (/^((apps|packages)\/[^/]+\/)?package\.json$/.test(path)) {
      const json = JSON.parse(text) as Record<string, unknown>;
      json["version"] = "0.0.0";
      if (path === "package.json" && description !== "") {
        json["description"] = description;
      }
      text = toJson(json);
    }
    result.set(rename(path), text);
  }
  return result;
}

/** The hooks of the example import the functions of one client. */
const withClient = (content: string, { webClient }: IAnswers) =>
  webClient === undefined
    ? content
    : content.replace(
        new RegExp(`/api/(?:${WEB_CLIENTS.join("|")})/(.+)\\.\\w+"`, "g"),
        `/api/${webClient}/$1.${webClient}"`,
      );

/** The repository as the answers want it. It reads and writes nothing. */
export function plan(
  files: Files,
  state: IState,
  answers: IAnswers,
): Map<string, string> {
  const parts = partsOf(answers);
  const has = hasOf(parts);
  const isFirst = !state.used;
  const keep = parts.has("setup");
  const gone = (keptBy: Record<string, string> = {}) =>
    Object.keys(keptBy).filter((key) => !evaluate(keptBy[key]!, has));

  if (isFirst) {
    const all = [...files.keys()];
    const missing = Object.keys(PATHS).find(
      (listed) => !all.some((path) => isIn(path, listed)),
    );
    if (missing) throw new SetupError(`The repository has no ${missing}`);
  }
  const removed = gone(PATHS);

  const result = new Map<string, string>();
  for (const [path, original] of files) {
    if (removed.some((folder) => isIn(path, folder))) continue;
    if (UNMARKED.some((folder) => path.startsWith(folder))) {
      result.set(path, original);
      continue;
    }
    let content = applyMarkers(original, has, { keep, path });
    for (const { paths, text, by = "", keptBy } of TEXTS) {
      if (!paths.includes(path) || evaluate(keptBy, has)) continue;
      if (isFirst && !original.includes(text)) {
        throw new SetupError(`${path} has no ${text}`);
      }
      content = content.replaceAll(text, by);
    }
    const keys = gone(KEYS[path]);
    if (keys.length > 0) content = removeKeys(path, content, keys, isFirst);
    const snapshot = Object.keys(TABLES).find((start) =>
      path.startsWith(start),
    );
    const tables = gone(snapshot === undefined ? {} : TABLES[snapshot]);
    if (tables.length > 0) content = removeTables(content, tables);
    if (path.endsWith("/.env.example")) {
      content = removeVariables(content, has, VARIABLES);
    }
    if (path.startsWith("apps/web/src/contexts/notes/hooks/")) {
      content = withClient(content, answers);
    }
    if (/\.tsx?$/.test(path) && content !== original) {
      content = removeUnusedImports(content);
    }
    result.set(path, content);
  }
  for (const { service, from, to, movedWhen } of SERVICES) {
    const source = files.get(from);
    const target = result.get(to);
    if (!evaluate(movedWhen, has) || !source || !target) continue;
    result.set(to, copyService(source, target, service));
  }
  if (!isFirst && !keep) return result;
  const named = isFirst ? start(result, state, answers) : result;
  if (keep) {
    named.set(
      STATE,
      toJson({ name: answers.name, used: true, parts: [...parts] }),
    );
  }
  return named;
}
