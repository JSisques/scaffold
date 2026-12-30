import {
  type AddressInfo,
  createConnection,
  createServer,
  type Socket,
} from "node:net";

/**
 * A way to Redis that the test can break: `down` closes every connection, and
 * `silent` accepts them and never answers.
 */
export async function redisProxy(state: "up" | "down" | "silent") {
  const target = new URL(process.env["REDIS_URL"]!);
  const sockets = new Set<Socket>();
  const track = (socket: Socket) => {
    sockets.add(socket.on("error", () => undefined));
    socket.on("close", () => sockets.delete(socket));
    return socket;
  };
  let connections = 0;
  const server = createServer((client) => {
    connections += 1;
    track(client);
    if (state === "down") return client.destroy();
    if (state === "silent") return;
    const redis = track(
      createConnection(Number(target.port || 6379), target.hostname),
    );
    client.pipe(redis).pipe(client);
    client.on("close", () => redis.destroy());
    redis.on("close", () => client.destroy());
  });
  await new Promise<void>((done) => server.listen(0, done));
  const url = new URL(target);
  url.hostname = "localhost";
  url.port = `${(server.address() as AddressInfo).port}`;
  const drop = () => sockets.forEach((socket) => socket.destroy());

  return {
    url: url.href,
    /** The connections that the clients have opened, also the refused ones. */
    connections: () => connections,
    up() {
      state = "up";
      // The client connects again, now with an answer.
      drop();
    },
    down() {
      state = "down";
      drop();
    },
    /** The open connections stay open, and nothing answers on them. */
    silence() {
      state = "silent";
      sockets.forEach((socket) => socket.unpipe().pause());
    },
    close() {
      server.close();
      drop();
    },
  };
}
