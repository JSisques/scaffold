import type { Server, ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { Logger } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";

const CHECK_INTERVAL_MS = 50;
// The time that Node.js keeps an idle connection by default. It has to fit, with
// the rest of the stop, in what the deployments give to the api.
const MAX_DRAIN_MS = 5_000;

/**
 * Before the app stops, it goes on answering and tells the clients to close the
 * connections that they keep. NestJS and its libraries close them with no warning, and a
 * request that a client sends at that moment is lost.
 */
export function drainConnections(app: NestExpressApplication): void {
  const server = app.getHttpServer() as Server;
  /** The last response of each open connection. */
  const connections = new Map<Socket, ServerResponse | undefined>();
  let draining = false;

  server.on("connection", (socket: Socket) => {
    connections.set(socket, undefined);
    socket.once("close", () => connections.delete(socket));
  });
  // Before the listener of Express, which may answer at once.
  server.prependListener("request", (request, response) => {
    connections.set(request.socket, response);
    if (draining) response.shouldKeepAlive = false;
  });

  // The stop waits for the others, as a subscription, by itself.
  const countKept = () =>
    [...connections.values()].filter(
      (response) => response?.shouldKeepAlive ?? true,
    ).length;

  // NestJS waits for it before it stops anything.
  const adapter = app.getHttpAdapter();
  const beforeClose = adapter.beforeClose?.bind(adapter);
  adapter.beforeClose = async () => {
    await beforeClose?.();
    draining = true;
    for (const response of connections.values()) {
      if (response && !response.headersSent) response.shouldKeepAlive = false;
    }
    const end = Date.now() + MAX_DRAIN_MS;
    while (countKept() > 0 && Date.now() < end) await wait(CHECK_INTERVAL_MS);
    const kept = countKept();
    if (kept > 0) {
      new Logger("Shutdown").warn(
        `Closes the connections that clients still keep: ${kept}`,
      );
    }
  };
}
