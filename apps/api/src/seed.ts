// Entry point of `db:seed`. The build of the app leaves it out, with every
// `*.seed.ts`, so the image has neither the command nor the example data.
import "reflect-metadata";
import { globSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { loadConfig } from "./core/config/load-config";
import { assertLocalDatabase } from "./core/seed/assert-local-database";
import type { Seed } from "./core/seed/seed.type";

async function runSeeds(): Promise<void> {
  assertLocalDatabase(
    loadConfig(process.env).databaseUrl,
    process.env["NODE_ENV"],
  );
  const app = await NestFactory.createApplicationContext(AppModule, {
    abortOnError: false,
    logger: ["error", "warn"],
  });
  try {
    // From the sources: the output may still have the seed of a deleted context.
    for (const file of globSync("contexts/*/*.seed.ts", {
      cwd: "src",
    }).sort()) {
      const compiled = path.resolve(__dirname, file.replace(/\.ts$/, ".js"));
      const { seed } = (await import(pathToFileURL(compiled).href)) as {
        seed: Seed;
      };
      console.log(`${path.basename(file)}: ${await seed(app)} added`);
    }
  } finally {
    await app.close();
  }
}

runSeeds().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
