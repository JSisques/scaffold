import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as prettier from "prettier";
import {
  GeneratorError,
  type IFile,
  type IGeneration,
} from "../model/model.ts";

/** As `pnpm format` would leave it. */
async function format(root: string, { path, content }: IFile) {
  const filepath = join(root, path);
  const { ignored, inferredParser } = await prettier.getFileInfo(filepath, {
    ignorePath: join(root, ".prettierignore"),
  });
  if (ignored || inferredParser === null) return content;
  const options = await prettier.resolveConfig(filepath);
  return prettier.format(content, { ...options, filepath });
}

/**
 * Computes and formats every file before the first write, so a problem leaves
 * the repository as it was. Returns the paths written.
 */
export async function write(
  root: string,
  { files, edits }: IGeneration,
): Promise<string[]> {
  const taken = files.find(({ path }) => existsSync(join(root, path)));
  if (taken !== undefined) {
    throw new GeneratorError(`The file ${taken.path} already exists`);
  }
  // Two edits of one file apply one after the other.
  const edited = new Map<string, string>();
  for (const { path, apply } of edits) {
    const file = join(root, path);
    const content =
      edited.get(path) ??
      (existsSync(file) ? readFileSync(file, "utf8") : undefined);
    if (content !== undefined) edited.set(path, apply(content));
  }
  const all = [
    ...files,
    ...[...edited].map(([path, content]) => ({ path, content })),
  ];
  const formatted = await Promise.all(
    all.map(async (file) => ({
      path: file.path,
      content: await format(root, file),
    })),
  );
  for (const { path, content } of formatted) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return formatted.map(({ path }) => path);
}
