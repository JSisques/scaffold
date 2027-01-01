import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runSetup } from "./cli.ts";
import { SetupError } from "./error.ts";
import { terminalPrompter } from "./prompts.ts";
import { changesOf, readFiles, writeFiles } from "./repository.ts";

const root = fileURLToPath(new URL("../../..", import.meta.url));

try {
  await runSetup(process.argv.slice(2), {
    prompter: terminalPrompter,
    isTTY: process.stdin.isTTY === true,
    log: (message) => console.log(message),
    changes: () => changesOf(root),
    read: () => readFiles(root),
    write: (before, after) => writeFiles(root, before, after),
    pnpm: (...args) =>
      spawnSync("pnpm", args, { cwd: root, stdio: "inherit" }).status === 0,
  });
} catch (error) {
  // Ctrl+C on a question.
  const left = error instanceof Error && error.name === "ExitPromptError";
  if (!(error instanceof SetupError) && !left) throw error;
  console.error(left ? "Nothing was changed." : error.message);
  process.exitCode = 1;
}
