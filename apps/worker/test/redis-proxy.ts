import {
  type AddressInfo,
  createConnection,
  createServer,
  type Socket,
} from "node:net";

/** A way to Redis that the test can cut. */
export async function redisProxy() {
  const target = new URL(process.env["REDIS_URL"]!);
  const sockets = new Set<Socket>();
  const server = createServer((client) => {
    const redis = createConnection(
      Number(target.port || 6379),
      target.hostname,
    );
    for (const socket of [client, redis]) {
      sockets.add(socket.on("error", () => undefined));
    }
    client.pipe(redis).pipe(client);
  });
  await new Promise<void>((done) => server.listen(0, done));
  const url = new URL(target);
  url.hostname = "localhost";
  url.port = `${(server.address() as AddressInfo).port}`;
  return {
    url: url.href,
    /** The connections stay open, and nothing answers on them. */
    silence() {
      sockets.forEach((socket) => socket.unpipe().pause());
    },
    cut() {
      server.close();
      sockets.forEach((socket) => socket.destroy());
    },
  };
}
