import type { Server, ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import type { NestExpressApplication } from "@nestjs/platform-express";

const CHECK_INTERVAL_MS = 50;

/**
 * Before the app stops, it goes on answering and tells the clients to close the
 * connections that they keep. NestJS and Apollo close them with no warning, and a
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

  // The stop waits for the others, as a tRPC subscription, by itself.
  const someIsKept = () =>
    [...connections.values()].some(
      (response) => response?.shouldKeepAlive ?? true,
    );

  // NestJS waits for it before it stops anything.
  const adapter = app.getHttpAdapter();
  const beforeClose = adapter.beforeClose?.bind(adapter);
  adapter.beforeClose = async () => {
    await beforeClose?.();
    draining = true;
    for (const response of connections.values()) {
      if (response && !response.headersSent) response.shouldKeepAlive = false;
    }
    // What the server promises to keep an idle connection.
    const end = Date.now() + server.keepAliveTimeout;
    while (someIsKept() && Date.now() < end) await wait(CHECK_INTERVAL_MS);
  };
}
