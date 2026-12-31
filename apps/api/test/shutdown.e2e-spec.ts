// Needs the migrations applied.
import { once } from "node:events";
import { Agent, get, type IncomingMessage, type Server } from "node:http";
import { type AddressInfo, connect } from "node:net";
import { Logger } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accessToken } from "./fake-provider";
import { startApp } from "./start-app";

describe("Shutdown (e2e)", () => {
  let app: NestExpressApplication;
  let server: Server;
  let port: number;

  beforeEach(async () => {
    app = await startApp();
    server = app.getHttpServer() as Server;
    port = (server.address() as AddressInfo).port;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Starts to stop, and waits for a moment in which the client does not know. */
  const startClosing = async () => {
    const closed = app.close();
    await new Promise((resolve) => setTimeout(resolve, 500));
    // In an object, because `await` would wait for the promise too.
    return { closed };
  };

  /** A connection that the server has, and that has not sent anything. */
  const openSilent = async () => {
    const accepted = once(server, "connection");
    const socket = connect(port);
    await accepted;
    return socket;
  };

  it.each([
    ["/v1/notes", 200],
    // So that no new request comes to it.
    ["/health/ready", 503],
  ])(
    "answers %s with %i on a kept connection, and closes it",
    async (path, status) => {
      const agent = new Agent({ keepAlive: true, maxSockets: 1 });
      const headers = { authorization: `Bearer ${await accessToken()}` };
      const send = async () => {
        const request = get({ port, path, agent, headers });
        const [response] = (await once(request, "response")) as [
          IncomingMessage,
        ];
        await once(response.resume(), "end");
        return {
          reused: request.reusedSocket,
          status: response.statusCode,
          connection: response.headers.connection,
        };
      };
      expect(await send()).toEqual({
        reused: false,
        status: 200,
        connection: "keep-alive",
      });

      const { closed } = await startClosing();
      const answer = await send().catch((error: Error) => error.message);
      await closed;

      expect(answer).toEqual({ reused: true, status, connection: "close" });
    },
    20_000,
  );

  it("answers the first request of a connection, and closes it", async () => {
    const socket = await openSilent();
    let answer = "";
    socket.on("data", (chunk: Buffer) => (answer += chunk.toString()));
    const ended = once(socket, "close");

    const { closed } = await startClosing();
    socket.write("GET /health/live HTTP/1.1\r\nHost: localhost\r\n\r\n");
    await ended;
    await closed;

    expect(answer).toMatch(/^HTTP\/1\.1 200 /);
    expect(answer).toMatch(/\r\nConnection: close\r\n/i);
  }, 20_000);

  it("stops with a connection that never sends anything, and says it", async () => {
    // The stop does not depend on it.
    server.keepAliveTimeout = 60_000;
    const warn = vi.spyOn(Logger.prototype, "warn");
    const socket = await openSilent();
    const ended = once(socket.resume(), "close");

    const start = Date.now();
    await app.close();

    // It waits 5 seconds for the connection, and a moment for the rest.
    const took = Date.now() - start;
    expect(took).toBeGreaterThan(4_000);
    expect(took).toBeLessThan(8_000);
    expect(warn).toHaveBeenCalledWith(
      "Closes the connections that clients still keep: 1",
    );
    await ended;
  }, 20_000);
});
