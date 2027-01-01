// Entry point of `graphql`, which writes the schema of the GraphQL transport to
// the repository.
import "reflect-metadata";
import { writeFileSync } from "node:fs";
import { type Type } from "@nestjs/common";
import { ModulesContainer, NestFactory } from "@nestjs/core";
import { GraphQLSchemaFactory } from "@nestjs/graphql";
import { printSchema } from "graphql";
import { AppModule } from "./app.module";

async function writeSchema(): Promise<void> {
  // The preview creates no provider, so it needs no service.
  const app = await NestFactory.create(AppModule, {
    preview: true,
    abortOnError: false,
    logger: ["error"],
  });

  // As the running app, give every class that is a provider: only the resolvers
  // add to the schema, so a new one is not forgotten.
  const classes = [...app.get(ModulesContainer).values()]
    .flatMap((module) => [...module.providers.values()])
    .filter(({ metatype, inject }) => metatype && !inject)
    .map(({ metatype }) => metatype as Type);
  const schema = await app
    .get(GraphQLSchemaFactory, { strict: false })
    .create(classes);

  writeFileSync("schema.graphql", `${printSchema(schema)}\n`);
}

writeSchema().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
