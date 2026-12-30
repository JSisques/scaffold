// Entry point of `openapi`, which writes the OpenAPI document of the REST
// transport to the repository.
import "reflect-metadata";
import { writeFileSync } from "node:fs";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { REST_VERSIONING } from "./core/http/rest-versioning.constants";
import { ProblemDetails } from "./core/openapi/problem-details";
import { problemResponse } from "./core/openapi/problem-response";

async function writeDocument(): Promise<void> {
  // The preview creates no provider, so it needs neither PostgreSQL nor Redis.
  // `core.module.ts` still reads `REDIS_URL` when it is imported: the script of
  // `package.json` gives it one that nothing connects to.
  const app = await NestFactory.create(AppModule, {
    preview: true,
    abortOnError: false,
    logger: ["error"],
  });
  app.enableVersioning(REST_VERSIONING);

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle("API")
      .setVersion("1")
      .addBearerAuth()
      .addGlobalResponse(problemResponse(429), problemResponse(500))
      .build(),
    { extraModels: [ProblemDetails] },
  );
  // Only REST has a version in its path: MCP and tRPC describe themselves.
  document.paths = Object.fromEntries(
    Object.entries(document.paths).filter(([path]) => /^\/v\d+\//.test(path)),
  );
  writeFileSync("openapi.json", `${JSON.stringify(document, null, 2)}\n`);
}

writeDocument().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
