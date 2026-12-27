import {
  type AddressInfo,
  createConnection,
  createServer,
  type Socket,
} from "node:net";

/** A way to the Redis of `target` that the test can cut and restore. */
export async function redisProxy(target: string) {
  const to = new URL(target);
  const sockets = new Set<Socket>();
  const server = createServer((client) => {
    const redis = createConnection(Number(to.port || 6379), to.hostname);
    for (const socket of [client, redis]) {
      sockets.add(socket.on("error", () => undefined));
    }
    client.pipe(redis).pipe(client);
  });
  const listen = (port: number) =>
    new Promise<void>((done) => server.listen(port, "127.0.0.1", done));
  await listen(0);
  const { port } = server.address() as AddressInfo;
  const url = new URL(to);
  url.hostname = "127.0.0.1";
  url.port = `${port}`;
  return {
    url: url.href,
    cut() {
      server.close();
      sockets.forEach((socket) => socket.destroy());
      sockets.clear();
    },
    restore: () => listen(port),
  };
}
