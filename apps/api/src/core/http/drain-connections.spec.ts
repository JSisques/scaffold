import { once } from "node:events";
import {
  Agent,
  get,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { drainConnections } from "./drain-connections";

@Module({})
class EmptyModule {}

// The agent of Node.js does not reuse a connection in its last second.
const KEEP_ALIVE_MS = 3_000;

describe("drainConnections", () => {
  let app: NestExpressApplication;
  let port: number;
  let agent: Agent;
  /** The responses of `/slow`, which the test ends. */
  let slow: ServerResponse[];

  beforeEach(async () => {
    slow = [];
    app = await NestFactory.create<NestExpressApplication>(EmptyModule, {
      logger: false,
    });
    drainConnections(app);
    app.use("/slow", (_request: unknown, response: ServerResponse) => {
      slow.push(response);
    });
    app.use("/stream", (_request: unknown, response: ServerResponse) => {
      // As a tRPC subscription.
      response.shouldKeepAlive = false;
      response.write("open");
      slow.push(response);
    });
    app.use("/fast", (_request: unknown, response: ServerResponse) => {
      response.end();
    });
    await app.listen(0);
    const server = app.getHttpServer() as Server;
    server.keepAliveTimeout = KEEP_ALIVE_MS;
    port = (server.address() as AddressInfo).port;
    agent = new Agent({ keepAlive: true, maxSockets: 1 });
  });

  afterEach(async () => {
    agent.destroy();
    await app.close();
  });

  const send = async (path: string) => {
    const request = get({ port, path, agent });
    const [response] = (await once(request, "response")) as [IncomingMessage];
    return { request, response };
  };

  const connectionOf = async (path: string) => {
    const { request, response } = await send(path);
    await once(response.resume(), "end");
    return {
      reused: request.reusedSocket,
      connection: response.headers.connection,
    };
  };

  const close = async () => {
    const start = Date.now();
    await app.close();
    return Date.now() - start;
  };

  it("answers on a kept connection, closes it and then stops", async () => {
    expect(await connectionOf("/fast")).toEqual({
      reused: false,
      connection: "keep-alive",
    });

    const closed = close();

    expect(await connectionOf("/fast")).toEqual({
      reused: true,
      connection: "close",
    });
    expect(await closed).toBeLessThan(KEEP_ALIVE_MS);
  });

  it("closes the connection of a request that was in progress", async () => {
    const answer = connectionOf("/slow");
    await expect.poll(() => slow).toHaveLength(1);

    const closed = close();
    await expect.poll(() => slow[0]?.shouldKeepAlive).toBe(false);
    slow[0]?.end();

    expect((await answer).connection).toBe("close");
    await closed;
  });

  it("does not wait for a stream that closes its connection", async () => {
    const { response } = await send("/stream");
    response.resume();

    const closed = close();
    // What ends the subscriptions runs after the drain.
    await expect
      .poll(() => app.getHttpServer().listening, { timeout: KEEP_ALIVE_MS / 2 })
      .toBe(false);
    slow[0]?.end();
    await closed;
  });
});
