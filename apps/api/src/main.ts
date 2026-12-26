import "reflect-metadata";
import { NestPinoLogger } from "@jsisques/nestjs-kit/logging";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { APP_CONFIG_TOKEN } from "./core/config/app-config-token.constants";
import type { IAppConfig } from "./core/config/load-config";
import { configureApp } from "./core/http/configure-app";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(NestPinoLogger));
  app.enableShutdownHooks();
  configureApp(app);
  const { port } = app.get<IAppConfig>(APP_CONFIG_TOKEN);
  await app.listen(port);
  Logger.log(`API listening on ${port}`, "Bootstrap");
}

void bootstrap();
