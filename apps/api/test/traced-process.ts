import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import request from "supertest";
import { accessToken } from "./fake-provider";
import { freePort } from "./free-port";

export { freePort };

export interface ISpan {
  service: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  attributes: { key: string; value: unknown }[];
}

interface IResourceSpans {
  resource: { attributes: { key: string; value: { stringValue: string } }[] };
  scopeSpans: { spans: Omit<ISpan, "service">[] }[];
}

const API = {
  main: path.resolve("dist/main.js"),
  portVariable: "PORT",
  ready: "API listening",
};

async function listen(server: Server): Promise<number> {
  await once(server.listen(0, "127.0.0.1"), "listening");
  return (server.address() as AddressInfo).port;
}

/** A destination of the traces that keeps what it receives. */
export async function startCollector() {
  const paths: string[] = [];
  const bodies: string[] = [];
  const collector = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      paths.push(req.url ?? "");
      bodies.push(body);
      res.setHeader("content-type", "application/json").end("{}");
    });
  });
  return { collector, paths, bodies, port: await listen(collector) };
}

/** A built app in its own process, as `pnpm start` runs it: the api by default. */
export async function startProcess(env: Record<string, string>, app = API) {
  // Before the process takes the environment: it has the issuer of the tests.
  const token = await accessToken();
  const port = await freePort();
  const grpcPort = await freePort(); // setup:if grpc
  const child: ChildProcess = spawn(process.execPath, [app.main], {
    env: {
      ...process.env,
      GRPC_PORT: `${grpcPort}`, // setup:if grpc
      ...env,
      NODE_ENV: "production",
      [app.portVariable]: `${port}`,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const exited = once(child, "exit");
  let output = "";
  const started = new Promise<void>((resolve) => {
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes(app.ready)) {
        resolve();
      }
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
  });
  await Promise.race([started, exited]);
  return {
    grpcPort, // setup:if grpc
    http: request
      .agent(`http://127.0.0.1:${port}`)
      .auth(token, { type: "bearer" }),
    output: () => output,
    stop: async () => {
      child.kill("SIGTERM");
      const [code, signal] = await exited;
      return { code, signal };
    },
  };
}

export const spansOf = (bodies: string[]): ISpan[] =>
  bodies.flatMap((body) =>
    (JSON.parse(body).resourceSpans as IResourceSpans[]).flatMap(
      ({ resource, scopeSpans }) => {
        const service = resource.attributes.find(
          ({ key }) => key === "service.name",
        )!.value.stringValue;
        return scopeSpans.flatMap(({ spans }) =>
          spans.map((span) => ({ ...span, service })),
        );
      },
    ),
  );

export const logsOf = (output: string): Record<string, unknown>[] =>
  output
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line));
