/**
 * The imports of a generated file. The templates write bodies without them, so
 * an operation or a type that is left out leaves no unused import.
 */

export interface ISymbol {
  /** A package, or a path from the root of the repository without extension. */
  module: string;
  /** Only a type: it is imported with `type`. */
  type: boolean;
  /** Imported as the default of its module. */
  default?: boolean;
}

export type SymbolTable = Readonly<Record<string, ISymbol>>;

export interface IBody {
  /** From the root of the repository. */
  path: string;
  body: string;
  /** Classes that this file only uses as types. */
  types?: string[];
}

/** The folder that `@/` points to, in the apps that have it. */
const ALIAS_ROOT = /^apps\/[^/]+\/src\//;

/**
 * The code without its comments, strings and regular expressions. What is inside
 * `${}` of a template literal stays.
 */
export function stripNonCode(source: string): string {
  let code = "";
  let index = 0;
  // How many braces are open inside each template literal being read.
  const templates: number[] = [];
  const skipString = (quote: string) => {
    for (index++; index < source.length && source[index] !== quote; index++) {
      if (source[index] === "\\") index++;
    }
    index++;
  };
  const skipTemplate = () => {
    for (; index < source.length; index++) {
      if (source[index] === "\\") index++;
      else if (source[index] === "`") {
        index++;
        return;
      } else if (source.startsWith("${", index)) {
        index += 2;
        templates.push(0);
        return;
      }
    }
  };
  while (index < source.length) {
    const char = source[index]!;
    if (source.startsWith("//", index)) {
      const end = source.indexOf("\n", index);
      index = end === -1 ? source.length : end;
    } else if (source.startsWith("/*", index)) {
      const end = source.indexOf("*/", index + 2);
      index = end === -1 ? source.length : end + 2;
    } else if (char === '"' || char === "'") {
      skipString(char);
      code += '""';
    } else if (
      char === "/" &&
      // `/>` closes a tag of JSX.
      source[index + 1] !== ">" &&
      /(^|[(=,:[!&|?{};+])\s*$/.test(code)
    ) {
      // A regular expression, not a division.
      let inClass = false;
      for (index++; index < source.length; index++) {
        const next = source[index];
        if (next === "\\") index++;
        else if (next === "[") inClass = true;
        else if (next === "]") inClass = false;
        else if (next === "/" && !inClass) break;
      }
      index++;
      code += '""';
    } else if (char === "`") {
      index++;
      skipTemplate();
      code += '""';
    } else if (char === "}" && templates.at(-1) === 0) {
      templates.pop();
      index++;
      code += " ";
      skipTemplate();
    } else {
      if (templates.length > 0 && char === "{")
        templates[templates.length - 1]!++;
      if (templates.length > 0 && char === "}")
        templates[templates.length - 1]!--;
      code += char;
      index++;
    }
  }
  return code;
}

/** The names that the code reads: not the ones after a dot, nor object keys. */
function identifiers(code: string, jsx: boolean): Set<string> {
  const names = new Set<string>();
  // `...spread` reads its name; `object.name` does not.
  for (const match of code.matchAll(
    /(?<![\w$]|(?<!\.\.)\.)[A-Za-z_$][\w$]*/g,
  )) {
    const after = code.slice(match.index + match[0].length);
    const before = code.slice(0, match.index);
    const isKey =
      /^\s*[?!]?:/.test(after) && /[{,;]\s*(readonly\s+)?$/.test(before);
    // `render={...}` is the name of an attribute, not the one of a function.
    const isAttribute = jsx && /^=["{]/.test(after) && /[\s-]$/.test(before);
    if (!isKey && !isAttribute) names.add(match[0]);
  }
  return names;
}

const folder = (path: string) => path.slice(0, path.lastIndexOf("/"));

/** `./` in the same folder; `@/` inside `src/`; a relative path from a test. */
export function specifier(from: string, to: string): string {
  if (!to.startsWith("apps/")) return to;
  if (folder(from) === folder(to)) {
    return `./${to.slice(to.lastIndexOf("/") + 1)}`;
  }
  if (ALIAS_ROOT.test(from)) return to.replace(ALIAS_ROOT, "@/");
  const source = folder(from).split("/");
  const target = to.split("/");
  let common = 0;
  while (source[common] === target[common]) common++;
  const up = "../".repeat(source.length - common);
  return `${up || "./"}${target.slice(common).join("/")}`;
}

/** Packages first, then `@/`, then relative ones. */
const rank = (module: string) =>
  module.startsWith("./") ? 2 : module.startsWith("@/") ? 1 : 0;

/** The body with the imports of the symbols of the table that it uses. */
export function withImports(file: IBody, table: SymbolTable): string {
  const used = identifiers(stripNonCode(file.body), file.path.endsWith(".tsx"));
  const own = file.path.replace(/\.tsx?$/, "");
  // A story can export a name that a library also has, such as `Empty`.
  const declared = new Set(Object.keys(declaredIn(file.body)));
  const modules = new Map<string, { name: string; type: boolean }[]>();
  const defaults = new Map<string, string>();
  for (const [name, symbol] of Object.entries(table)) {
    if (!used.has(name) || declared.has(name) || symbol.module === own)
      continue;
    const module = specifier(file.path, symbol.module);
    if (symbol.default) {
      defaults.set(module, name);
      continue;
    }
    const names = modules.get(module) ?? [];
    names.push({
      name,
      type: symbol.type || (file.types?.includes(name) ?? false),
    });
    modules.set(module, names);
  }
  const named = [...modules].map(([module, names]) => {
    const allTypes = names.every(({ type }) => type);
    const list = names
      .map(({ name, type }) => (type && !allTypes ? `type ${name}` : name))
      .join(", ");
    return [module, `${allTypes ? "type " : ""}{ ${list} }`] as const;
  });
  const imports = [...defaults, ...named]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([module, names]) => `import ${names} from "${module}";\n`)
    .join("");
  // The comment of the file goes before its imports.
  const [, header = "", rest = ""] =
    /^((?:\/\/[^\n]*\n)*)([\s\S]*)$/.exec(file.body) ?? [];
  return imports === "" ? file.body : `${header}${imports}\n${rest}`;
}

/** The names that a file exports, and whether each one is only a type. */
function declaredIn(body: string): Record<string, boolean> {
  return Object.fromEntries(
    [
      ...body.matchAll(
        /^export (?:default )?(?:abstract )?(class|interface|type|const|function|async function) (\w+)/gm,
      ),
    ].map(([, kind, name]) => [name!, kind === "interface" || kind === "type"]),
  );
}

/** The symbols that the files declare, so no table of them is kept by hand. */
export function declaredSymbols(files: IBody[]): Record<string, ISymbol> {
  const table: Record<string, ISymbol> = {};
  for (const { path, body } of files) {
    // Nothing imports a story or a spec, and their exports are not names to find.
    if (/\.(spec|stories)\.tsx?$/.test(path)) continue;
    const module = path.replace(/\.tsx?$/, "");
    for (const [name, type] of Object.entries(declaredIn(body))) {
      table[name] = { module, type };
    }
  }
  return table;
}

const transportOf = (path: string) => /\/transport\/([^/]+)\//.exec(path)?.[1];

/**
 * The files with their imports. Two transports can declare the same name, as the
 * schemas of MCP and tRPC do: a file of a transport takes its own. `overrides`
 * gives the names that mean something else in one transport.
 */
export function importAll(
  files: IBody[],
  external: SymbolTable,
  overrides: Readonly<Record<string, SymbolTable>> = {},
): { path: string; content: string }[] {
  const shared = { ...external, ...declaredSymbols(files) };
  return files.map((file) => {
    const transport = transportOf(file.path);
    const table =
      transport === undefined
        ? shared
        : {
            ...shared,
            ...declaredSymbols(
              files.filter(({ path }) => transportOf(path) === transport),
            ),
            ...overrides[transport],
          };
    return { path: file.path, content: withImports(file, table) };
  });
}
