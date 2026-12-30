#!/usr/bin/env node
// Watch-mode dev runner for the `dev` script of the app that calls it.
//
// The Nest CLI is deliberately not used (it pins its own TypeScript ~6,
// which is incompatible with the workspace TypeScript 7), so this script
// runs the two watchers itself: `tsc --watch` recompiles src into dist,
// and `node --watch` restarts the server whenever the build output
// changes.
import { spawn } from "node:child_process";
import { existsSync, rmSync, statSync } from "node:fs";
import module from "node:module";
import path from "node:path";
import url from "node:url";
import fs from "node:fs";
import { exitCodeFor, isFreshBuild } from "./dev-lib.mjs";

const root = process.cwd();
const dist = path.join(root, "dist");
const entry = path.join(dist, "main.js");
const aliasHook = url.pathToFileURL(
  path.join(import.meta.dirname, "dev-alias.mjs"),
).href;
const startedAt = Date.now();

// A leftover build must not boot the server before tsc recompiles.
rmSync(dist, { recursive: true, force: true });

// TypeScript 7 ships a native compiler. Spawn it directly (no shell) so
// that killing the runner terminates the real tsc process, also on Windows.
const tsRequire = module.createRequire(path.join(root, "package.json"));
const tsDir = path.dirname(tsRequire.resolve("typescript/package.json"));
const { default: getExePath } = await import(
  url.pathToFileURL(path.join(tsDir, "lib", "getExePath.js")).href
);
const tscExe = getExePath({ fs, module, path, url });

const tsc = spawn(
  tscExe,
  ["-p", "tsconfig.build.json", "--watch", "--preserveWatchOutput"],
  { cwd: root, stdio: "inherit" },
);

let server = null;
let stopped = false;
const poll = setInterval(() => {
  const mtime = existsSync(entry) ? statSync(entry).mtimeMs : null;
  if (server === null && isFreshBuild(mtime, startedAt)) {
    server = spawn(
      process.execPath,
      ["--env-file-if-exists=.env", "--import", aliasHook, "--watch", entry],
      {
        cwd: root,
        stdio: "inherit",
      },
    );
    server.on("exit", (code) => stop(exitCodeFor(code)));
    server.on("error", (error) => {
      console.error(error);
      stop(1);
    });
  }
}, 250);

function stop(code) {
  if (stopped) {
    return;
  }
  stopped = true;
  clearInterval(poll);
  tsc.kill();
  server?.kill();
  process.exit(code);
}

tsc.on("exit", (code) => {
  // tsc exited (crash, or killed) before or during the first compile;
  // there is nothing left to watch.
  stop(exitCodeFor(code));
});

tsc.on("error", (error) => {
  console.error(error);
  stop(1);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(0));
}
