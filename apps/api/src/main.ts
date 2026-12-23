import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { resolvePort } from "./core/config/port";

async function bootstrap(): Promise<void> {
  const port = resolvePort(process.env["PORT"]);
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await app.listen(port);
  Logger.log(`API listening on ${port}`, "Bootstrap");
}

void bootstrap();
