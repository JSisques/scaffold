import "reflect-metadata";
// Before the rest, so that it can instrument what they import.
import "./core/tracing/tracing-sdk";
import { NestPinoLogger } from "@jsisques/nestjs-kit/logging";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { APP_CONFIG_TOKEN } from "./core/config/app-config-token.constants";
import type { IAppConfig } from "./core/config/load-config";
import { QueueJobRunner } from "./core/queue/queue-job.runner";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(NestPinoLogger));
  // Exit once everything is closed, also with a client still trying to connect.
  app.enableShutdownHooks(undefined, { useProcessExit: true });
  const { port } = app.get<IAppConfig>(APP_CONFIG_TOKEN);
  await app.listen(port);
  Logger.log(`Worker listening on ${port}`, "Bootstrap");
  // After `listen`, so that the health checks answer while Redis is down.
  await app.get(QueueJobRunner).start();
}

void bootstrap();
