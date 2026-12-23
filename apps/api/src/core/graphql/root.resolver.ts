import { Query, Resolver } from "@nestjs/graphql";

/**
 * A schema needs at least one query. This one keeps the app booting when no
 * context has resolvers.
 */
@Resolver()
export class RootResolver {
  @Query(() => Boolean)
  alive(): boolean {
    return true;
  }
}
