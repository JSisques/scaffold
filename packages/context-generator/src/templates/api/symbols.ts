/**
 * The module of each name that the api templates use and do not declare. The
 * ones they declare are read from their files.
 */
import type { ISymbol, SymbolTable } from "../../output/imports.ts";

const group = (module: string, names: string, type = false) =>
  Object.fromEntries(
    names
      .split(/\s+/)
      .map((name): [string, ISymbol] => [name, { module, type }]),
  );

const types = (module: string, names: string) => group(module, names, true);

const SOURCE = "apps/api/src";
const TEST = "apps/api/test";

export const API_SYMBOLS: SymbolTable = {
  ...group("vitest", "afterAll beforeAll beforeEach describe expect it vi"),
  ...group(
    "@jsisques/ddd-kit/domain",
    `AggregateRoot BooleanValueObject Builder Criteria DateValueObject
    DomainEvent DomainException FieldIsRequiredException FILTER_OPERATOR
    FilterFieldRegistry generateUuidV7 InvalidBooleanException
    InvalidDateException InvalidFilterFieldException InvalidNumberException
    InvalidStringException InvalidUuidException NumberValueObject
    PaginatedResult SORT_DIRECTION StringValueObject UuidValueObject
    VersionConflictException`,
  ),
  ...types(
    "@jsisques/ddd-kit/domain",
    "FilterFieldDefinition IBuilderFactory IFilter IReadRepository IWriteRepository",
  ),
  ...group(
    "@jsisques/ddd-kit/application",
    "Command convertFields InvalidRequestException Query",
  ),
  ...types(
    "@jsisques/ddd-kit/application",
    "IClock ICommandBus ICommandHandler IEventBus IQueryBus IQueryHandler",
  ),
  ...group("@jsisques/ddd-kit/infrastructure", "FixedClock"),
  ...types("@jsisques/ddd-kit/infrastructure", "IPersistenceMapper"),
  ...group("@jsisques/ddd-kit/mcp", "McpToolRegistry"),
  ...types("@jsisques/ddd-kit/mcp", "IMcpTool"),
  ...group(
    "@jsisques/ddd-kit/transport",
    "ErrorStatusRegistry toCriteria validateInput",
  ),
  ...group("@jsisques/nestjs-kit/auth", "RequirePermissions"),
  ...group(
    "@jsisques/nestjs-kit/cqrs",
    "COMMAND_BUS CommandHandler EVENT_BUS QUERY_BUS QueryHandler",
  ),
  ...group("@jsisques/nestjs-kit/graphql", "CriteriaArg"),
  ...group("@jsisques/nestjs-kit/http", "HttpErrorsModule"),
  ...group("@jsisques/nestjs-kit/mcp", "McpTool"),
  ...group(
    "@jsisques/nestjs-kit/mikro-orm",
    "MikroOrmReadRepository MikroOrmUnitOfWork MikroOrmWriteRepository UNIT_OF_WORK",
  ),
  ...group("@jsisques/nestjs-kit/trpc", "requirePermissions trpc"),
  ...group("@mikro-orm/core", "defineEntity MikroORM p"),
  ...types("@mikro-orm/core", "InferEntity"),
  ...group("@mikro-orm/nestjs", "MikroOrmModule"),
  ...group("@mikro-orm/postgresql", "EntityManager"),
  ...group("@modelcontextprotocol/sdk/client/index.js", "Client"),
  ...group(
    "@modelcontextprotocol/sdk/client/streamableHttp.js",
    "StreamableHTTPClientTransport",
  ),
  ...group(
    "@nestjs/common",
    "Body Controller Delete Get HttpCode Inject Injectable Module Param Patch Post",
  ),
  ...types("@nestjs/common", "INestApplication"),
  ...group(
    "@nestjs/swagger",
    "ApiBearerAuth ApiCreatedResponse ApiNoContentResponse ApiOkResponse ApiProperty",
  ),
  ...group("@trpc/client", "createTRPCClient httpBatchLink"),
  ...group("zod", "z"),
  ...group(`${SOURCE}/core/clock/clock-token.constants`, "CLOCK_TOKEN"),
  ...group(`${SOURCE}/core/openapi/api-problems.decorator`, "ApiProblems"),
  ...group(`${SOURCE}/core/openapi/list-criteria.decorator`, "ListCriteria"),
  ...group(
    `${SOURCE}/core/pagination/default-page-size.constants`,
    "DEFAULT_PAGE_SIZE",
  ),
  ...group(
    `${SOURCE}/core/pagination/max-page-size.constants`,
    "MAX_PAGE_SIZE",
  ),
  ...types(`${SOURCE}/app-router.constants`, "AppRouter"),
  ...group(`${TEST}/start-app`, "signedIn startApp"),
  ...group(`${TEST}/fake-provider`, "accessToken"),
};

/** `@nestjs/graphql` has a `Query` too. */
export const GRAPHQL_SYMBOLS: SymbolTable = group(
  "@nestjs/graphql",
  "Args Field InputType Int Float Mutation ObjectType Query Resolver",
);
