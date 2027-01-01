const IMPORT =
  /^import\s+(?<type>type\s+)?(?<what>[^;"']+?)\s+from\s+(?<from>["'][^"']+["']);\n/gm;

const localName = (specifier: string) =>
  specifier
    .replace(/^type\s+/, "")
    .split(/\s+as\s+/)
    .at(-1)!
    .trim();

/** Removes from the imports the names that the file no longer uses. */
export function removeUnusedImports(content: string): string {
  const body = content
    .replace(IMPORT, "")
    // A comment can name what it no longer has.
    .replace(/^\s*(\/\/|\/?\*).*$/gm, "");
  const isUsed = (name: string) =>
    new RegExp(`(?<![\\w$])${name.replaceAll("$", "\\$")}(?![\\w$])`).test(
      body,
    );
  return content.replace(
    IMPORT,
    (statement, type: string | undefined, what: string, from: string) => {
      const list = /\{([\s\S]*)\}/.exec(what);
      const named = (list?.[1] ?? "")
        .split(",")
        .map((specifier) => specifier.trim())
        .filter(Boolean);
      const main = what
        .replace(/\{[\s\S]*\}/, "")
        .replaceAll(",", "")
        .trim();
      const names = named.filter((specifier) => isUsed(localName(specifier)));
      const isMainUsed = main !== "" && isUsed(localName(main));
      if (names.length === named.length && isMainUsed === (main !== "")) {
        return statement;
      }
      const left = [
        ...(isMainUsed ? [main] : []),
        ...(names.length > 0 ? [`{ ${names.join(", ")} }`] : []),
      ].join(", ");
      return left === "" ? "" : `import ${type ?? ""}${left} from ${from};\n`;
    },
  );
}
