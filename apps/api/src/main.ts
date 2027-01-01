import "reflect-metadata";
// Before the rest, so that it can instrument what they import.
import "./core/tracing/tracing-sdk";
import { NestPinoLogger } from "@jsisques/nestjs-kit/logging";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { APP_CONFIG_TOKEN } from "./core/config/app-config-token.constants";
import type { IAppConfig } from "./core/config/load-config";
import { configureGrpc } from "./core/grpc/configure-grpc";
import { configureApp } from "./core/http/configure-app";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(NestPinoLogger));
  app.enableShutdownHooks();
  configureApp(app);
  // setup:if grpc
  configureGrpc(app);
  await app.startAllMicroservices();
  // setup:end
  const { port } = app.get<IAppConfig>(APP_CONFIG_TOKEN);
  await app.listen(port);
  Logger.log(`API listening on ${port}`, "Bootstrap");
}

void bootstrap();
