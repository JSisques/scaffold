// Needs the migrations applied.
import { once } from "node:events";
import { Agent, get, type IncomingMessage } from "node:http";
import { type AddressInfo, connect } from "node:net";
import { describe, expect, it } from "vitest";
import { accessToken } from "./fake-provider";
import { startApp } from "./start-app";

describe("Shutdown (e2e)", () => {
  it("answers a request that arrives on a kept connection, and closes it", async () => {
    const app = await startApp();
    const { port } = app.getHttpServer().address() as AddressInfo;
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    const headers = { authorization: `Bearer ${await accessToken()}` };
    const findNotes = async () => {
      const request = get({ port, path: "/v1/notes", agent, headers });
      const [response] = (await once(request, "response")) as [IncomingMessage];
      await once(response.resume(), "end");
      return {
        reused: request.reusedSocket,
        status: response.statusCode,
        connection: response.headers.connection,
      };
    };
    expect(await findNotes()).toEqual({
      reused: false,
      status: 200,
      connection: "keep-alive",
    });

    const closed = app.close();
    // The client does not know yet that the app stops.
    await new Promise((resolve) => setTimeout(resolve, 500));
    const answer = await findNotes().catch((error: Error) => error.message);
    await closed;

    expect(answer).toEqual({ reused: true, status: 200, connection: "close" });
  }, 20_000);

  it("stops with a connection that never sends anything", async () => {
    const app = await startApp();
    const { port } = app.getHttpServer().address() as AddressInfo;
    const accepted = once(app.getHttpServer(), "connection");
    const socket = connect(port);
    const ended = once(socket.resume(), "close");
    await accepted;

    const start = Date.now();
    await app.close();

    // It waits 5 seconds for the connection, and a moment for the rest.
    const took = Date.now() - start;
    expect(took).toBeGreaterThan(4_000);
    expect(took).toBeLessThan(8_000);
    await ended;
  }, 20_000);
});
