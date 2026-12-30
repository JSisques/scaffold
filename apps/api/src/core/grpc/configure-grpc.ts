import { ServerInterceptingCall, type ServerInterceptor } from "@grpc/grpc-js";
import { connectGrpc } from "@jsisques/nestjs-kit/grpc";
import type { INestApplication } from "@nestjs/common";
import {
  NOTES_GRPC_PACKAGE,
  NOTES_LOADER_OPTIONS,
  NOTES_PROTO_PATH,
} from "@repo/contracts/notes";
import { RequestGrants } from "@/core/auth/request-grants";
import { APP_CONFIG_TOKEN } from "@/core/config/app-config-token.constants";
import type { IAppConfig } from "@/core/config/load-config";

/**
 * Opens the grants of each call, as the middleware of `AuthenticationModule` does
 * for HTTP.
 */
const openGrants =
  (grants: RequestGrants): ServerInterceptor =>
  (_method, call) =>
    new ServerInterceptingCall(call, {
      start: (next) =>
        next({
          // grpc-js runs the handler of a call with one request from here.
          onReceiveHalfClose: (next) => grants.run(next),
        }),
    });

/** The gRPC port of `main.ts`, which the end-to-end tests share. */
export function configureGrpc(app: INestApplication): void {
  const { grpcPort, grpcReflection } = app.get<IAppConfig>(APP_CONFIG_TOKEN);
  connectGrpc(app, {
    url: `0.0.0.0:${grpcPort}`,
    package: NOTES_GRPC_PACKAGE,
    protoPath: NOTES_PROTO_PATH,
    loader: NOTES_LOADER_OPTIONS,
    reflection: grpcReflection,
    // The rate limit counts a stream only when it opens.
    maxStreams: 5,
    channelOptions: {
      interceptors: [openGrants(app.get(RequestGrants))],
    },
    // A stream never ends by itself and holds the stop until this limit, and
    // Docker kills the app after 10 seconds.
    gracePeriod: 5_000,
  });
}
