// Watch-mode dev runner for `pnpm run dev`.
//
// The Nest CLI is deliberately not used (it pins its own TypeScript ~6,
// which is incompatible with the workspace TypeScript 7), so this script
// runs the two watchers itself: `tsc --watch` recompiles src into dist,
// and `node --watch` restarts the server whenever the build output
// changes.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const entry = join(root, "dist", "main.js");

const tsc = spawn(
  "tsc",
  ["-p", "tsconfig.build.json", "--watch", "--preserveWatchOutput"],
  { cwd: root, stdio: "inherit", shell: process.platform === "win32" },
);

let server = null;
let stopped = false;
const poll = setInterval(() => {
  if (server === null && existsSync(entry)) {
    server = spawn(process.execPath, ["--watch", entry], {
      cwd: root,
      stdio: "inherit",
    });
    server.on("exit", (code) => stop(code ?? 0));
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
  stop(code ?? 0);
});

tsc.on("error", (error) => {
  console.error(error);
  stop(1);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(0));
}
