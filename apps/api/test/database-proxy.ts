import {
  type AddressInfo,
  createConnection,
  createServer,
  type Socket,
} from "node:net";

/** A way to PostgreSQL that the test can hold, to keep a query in progress. */
export async function databaseProxy() {
  const target = new URL(process.env["DATABASE_URL"]!);
  const sockets: Socket[] = [];
  let held: (() => void)[] | undefined;
  let text = "";
  const server = createServer((client) => {
    const database = createConnection(
      Number(target.port || 5432),
      target.hostname,
    );
    sockets.push(client, database);
    client.on("error", () => database.destroy());
    database.on("error", () => client.destroy());
    client.on("data", (chunk) => {
      if (!held) return database.write(chunk);
      text += chunk.toString();
      held.push(() => database.write(chunk));
    });
    client.on("end", () => database.end());
    database.pipe(client);
  });
  await new Promise<void>((done) => server.listen(0, done));
  const url = new URL(target);
  url.hostname = "localhost";
  url.port = `${(server.address() as AddressInfo).port}`;

  return {
    url: url.href,
    hold() {
      held = [];
    },
    /** What the app has sent since `hold`. */
    held: () => text,
    release() {
      held?.forEach((send) => send());
      held = undefined;
    },
    close() {
      server.close();
      sockets.forEach((socket) => socket.destroy());
    },
  };
}
