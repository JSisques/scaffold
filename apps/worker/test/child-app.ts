import { type ChildProcess, spawn } from "node:child_process";
import { createServer } from "node:net";
import { join } from "node:path";
import { onTestFinished, vi } from "vitest";

/** The built app, as `pnpm start` runs it. */
export function runApp(env: Record<string, string | undefined>) {
  const child = spawn(process.execPath, [join("dist", "main.js")], {
    cwd: join(__dirname, ".."),
    env: { ...process.env, ...env },
  });
  // A test that fails leaves it taking the jobs of the next ones.
  onTestFinished(() => void child.kill("SIGKILL"));
  let output = "";
  child.stdout.on("data", (data) => (output += data));
  child.stderr.on("data", (data) => (output += data));
  return {
    child,
    output: () => output,
    exit: new Promise<number | NodeJS.Signals | null>((done) =>
      child.once("exit", (code, signal) => done(code ?? signal)),
    ),
  };
}

export async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, done));
  const { port } = server.address() as { port: number };
  await new Promise((done) => server.close(done));
  return port;
}

/** Waits for the readiness answer of an app that is starting. */
export async function readiness(child: ChildProcess, port: number) {
  return vi.waitFor(
    async () => {
      if (child.exitCode !== null) throw new Error("The app has exited");
      const response = await fetch(`http://localhost:${port}/health/ready`);
      return { status: response.status, body: await response.json() };
    },
    { timeout: 10_000, interval: 100 },
  );
}
