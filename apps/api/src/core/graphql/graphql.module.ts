import { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import { ApolloDriver, type ApolloDriverConfig } from "@nestjs/apollo";
import { Module } from "@nestjs/common";
import { GraphQLModule } from "@nestjs/graphql";
import { formatGraphQLError } from "./format-graphql-error";
import { RootResolver } from "./root.resolver";

/** `POST /graphql`, with a code-first schema built from the resolvers. */
@Module({
  imports: [
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      inject: [ErrorStatusRegistry],
      useFactory: (registry: ErrorStatusRegistry) => ({
        autoSchemaFile: true,
        includeStacktraceInErrorResponses: false,
        formatError: (formatted, error) =>
          formatGraphQLError(formatted, error, registry),
      }),
    }),
  ],
  providers: [RootResolver],
})
export class GraphqlModule {}
