import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { APP_CONFIG } from "./core/config/app-config.constants";
import type { IAppConfig } from "./core/config/load-config";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  const { port } = app.get<IAppConfig>(APP_CONFIG);
  await app.listen(port);
  Logger.log(`API listening on ${port}`, "Bootstrap");
}

void bootstrap();
