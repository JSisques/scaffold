import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { SetupError } from "./error.ts";
import type { Files } from "./plan.ts";

function git(root: string, ...args: string[]): string {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 2 ** 26,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    throw new SetupError("The project has to be in git, with a commit");
  }
}

export const changesOf = (root: string): string[] => {
  git(root, "rev-parse", "HEAD");
  return git(root, "status", "--porcelain", "--untracked-files=all")
    .split("\n")
    .filter(Boolean);
};

/** The files that git has, without the binary ones and the lockfile. */
export function readFiles(root: string): Files {
  const files = git(root, "ls-files", "-z")
    .split("\0")
    .filter((path) => path !== "" && path !== "pnpm-lock.yaml")
    .map((path) => [path, readFileSync(join(root, path), "utf8")] as const);
  return new Map(files.filter(([, content]) => !content.includes("\0")));
}

const BUILT = ["node_modules", "dist", ".turbo"];

/** With the folders that only have what was built. */
function remove(root: string, path: string): void {
  rmSync(join(root, path), { force: true });
  for (let folder = dirname(path); folder !== "."; folder = dirname(folder)) {
    const left = readdirSync(join(root, folder));
    if (left.some((name) => !BUILT.includes(name))) return;
    rmSync(join(root, folder), { recursive: true });
  }
}

export function writeFiles(root: string, before: Files, after: Files): void {
  const changed = [...after].filter(
    ([path, content]) => before.get(path) !== content,
  );
  for (const [path, content] of changed) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  for (const path of before.keys()) {
    if (!after.has(path)) remove(root, path);
  }
  // It keeps the output of the files that are gone.
  for (const folder of ["apps", "packages"]) {
    for (const name of readdirSync(join(root, folder))) {
      rmSync(join(root, folder, name, "dist"), {
        recursive: true,
        force: true,
      });
    }
  }
  // Not with `pnpm exec`, which would install first.
  const { status } = spawnSync(
    process.execPath,
    [
      "node_modules/prettier/bin/prettier.cjs",
      "--write",
      "--ignore-unknown",
      ...changed.map(([path]) => path),
    ],
    { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
  );
  if (status !== 0) throw new SetupError("The files could not be formatted");
}
