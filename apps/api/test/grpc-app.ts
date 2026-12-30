// The app with its gRPC port, as `main.ts` starts it, and a real client of it.
import {
  credentials,
  InterceptingCall,
  type Interceptor,
  loadPackageDefinition,
  Metadata,
  type ServiceError,
} from "@grpc/grpc-js";
import { loadSync } from "@grpc/proto-loader";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import {
  type INotesProtoPackage,
  NOTES_LOADER_OPTIONS,
  NOTES_PROTO_PATH,
} from "@repo/contracts/notes";
import { AppModule } from "../src/app.module";
import { configureGrpc } from "../src/core/grpc/configure-grpc";
import { configureApp } from "../src/core/http/configure-app";
import { accessToken, testProvider } from "./fake-provider";
import { freePort } from "./free-port";

const { notes } = loadPackageDefinition(
  loadSync(NOTES_PROTO_PATH, NOTES_LOADER_OPTIONS),
) as unknown as INotesProtoPackage;

const bearer =
  (token: string): Interceptor =>
  (options, nextCall) =>
    new InterceptingCall(nextCall(options), {
      start: (metadata, listener, next) => {
        metadata.set("authorization", `Bearer ${token}`);
        next(metadata, listener);
      },
    });

/** A real client, which sends `token` in every call, if it has one. */
export const notesClient = (port: number, token?: string) =>
  new notes.v1.NotesService(`127.0.0.1:${port}`, credentials.createInsecure(), {
    interceptors: token ? [bearer(token)] : [],
  });

/** The answer of a unary call, or its error. */
export const unary = <T>(
  call: (
    metadata: Metadata,
    done: (error: ServiceError | null, answer?: T) => void,
  ) => void,
  headers: Record<string, string> = {},
): Promise<T> => {
  const metadata = new Metadata();
  Object.entries(headers).forEach(([key, value]) => metadata.set(key, value));
  return new Promise((resolve, reject) => {
    call(metadata, (error, answer) =>
      error ? reject(error) : resolve(answer as T),
    );
  });
};

/** The app, and a client of a signed in user with every permission. */
export async function startGrpcApp() {
  await testProvider();
  const port = await freePort();
  process.env["GRPC_PORT"] = `${port}`;
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  configureGrpc(app);
  await app.startAllMicroservices();
  await app.listen(0);
  const client = notesClient(port, await accessToken());
  return {
    app,
    port,
    client,
    close: async () => {
      client.close();
      await app.close();
    },
  };
}
