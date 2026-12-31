import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runCli } from "./cli.ts";
import { terminalPrompter } from "./input/prompts.ts";
import { GeneratorError } from "./model/model.ts";

const root = fileURLToPath(new URL("../../..", import.meta.url));

try {
  await runCli(process.argv.slice(2), {
    root,
    prompter: terminalPrompter,
    isTTY: process.stdin.isTTY === true,
    log: (message) => console.log(message),
    run: (script) =>
      spawnSync("pnpm", ["run", script], { cwd: root, stdio: "inherit" })
        .status === 0,
  });
} catch (error) {
  // Ctrl+C on a question.
  const left = error instanceof Error && error.name === "ExitPromptError";
  if (!(error instanceof GeneratorError) && !left) throw error;
  console.error(left ? "Nothing was written." : error.message);
  process.exitCode = 1;
}
