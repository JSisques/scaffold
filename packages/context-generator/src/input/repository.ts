import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  TRANSPORTS,
  WEB_CLIENTS,
  type Transport,
  type WebClient,
} from "../model/model.ts";

/** What the repository has now: a part that was removed is not offered. */
export interface IRepository {
  /** The transports whose platform code is still there. */
  transports: Transport[];
  /** The clients that the web app has: none without the web app. */
  webClients: WebClient[];
  /** Whether it has the tests in a browser. */
  e2e: boolean;
  /** The names that the shared texts of the web app use. */
  textKeys: string[];
  /** The contexts of the api and of the web app. */
  contexts: string[];
  /** The entities of the api and the worker, which share the database. */
  entities: string[];
  /** The routes, procedures and permissions already taken. */
  routes: string[];
}

/** Tables of `@jsisques/nestjs-kit`. */
const PLATFORM_ENTITIES = [
  "outbox-message",
  "inbox-message",
  "dead-letter-message",
  "stored-event",
];
const PLATFORM_ROUTES = [
  "auth",
  "health",
  "metrics",
  "graphql",
  "mcp",
  "trpc",
  "docs",
];

const folders = (path: string) =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];

const read = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : "";

const files = (path: string): string[] =>
  existsSync(path)
    ? readdirSync(path, { recursive: true, encoding: "utf8" })
        .filter((file) => /(controller|constants)\.ts$/.test(file))
        .map((file) => join(path, file))
    : [];

const camelToKebab = (text: string) =>
  text.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

/** The file of each client of the web app. */
const CLIENT_FILES: Record<WebClient, string> = {
  rest: "http-client",
  trpc: "trpc-client",
  graphql: "graphql-client",
};

export function readRepository(root: string): IRepository {
  const api = join(root, "apps/api/src");
  const has: Record<Transport, boolean> = {
    rest: existsSync(join(api, "core/openapi/list-criteria.decorator.ts")),
    graphql: existsSync(join(api, "core/graphql")),
    mcp: read(join(api, "core/core.module.ts")).includes("McpModule"),
    trpc: existsSync(join(api, "app-router.constants.ts")),
  };
  const contexts = ["apps/api", "apps/worker", "apps/web"].flatMap((app) => {
    const path = join(root, app, "src/contexts");
    return folders(path).map((name) => ({
      app,
      name,
      path: join(path, name),
    }));
  });
  const entities = contexts.flatMap(({ path }) => [
    ...folders(join(path, "domain/aggregates")),
    ...folders(join(path, "domain/view-models")),
    ...folders(join(path, "infrastructure/persistence/mikro-orm/entities")),
  ]);
  const routes = contexts
    .flatMap(({ path }) => files(path))
    .flatMap((file) => {
      const source = readFileSync(file, "utf8");
      return [
        ...source.matchAll(/@Controller\(\s*["']([^"']+)["']/g),
        // A permission, such as `notes.read`.
        ...source.matchAll(/["']([a-z0-9-]+)\.(?:read|write)["']/g),
      ].map(([, route]) => route!);
    });
  const procedures = [
    ...read(join(api, "app-router.constants.ts")).matchAll(
      /^\s*(?:APP_ROUTER\s*=\s*\{\s*)?(\w+)\s*:/gm,
    ),
  ].map(([, key]) => camelToKebab(key!));
  const web = join(root, "apps/web/src");
  const webClients = existsSync(join(web, "app.tsx"))
    ? WEB_CLIENTS.filter((client) =>
        existsSync(join(web, `core/dependencies/${CLIENT_FILES[client]}.ts`)),
      )
    : [];
  const texts = read(join(web, "shared/i18n/en.json"));
  return {
    transports: TRANSPORTS.filter((transport) => has[transport]),
    webClients,
    e2e: existsSync(join(root, "apps/e2e/tests/session.ts")),
    textKeys: texts === "" ? [] : Object.keys(JSON.parse(texts) as object),
    contexts: [
      ...new Set(
        contexts
          .filter(({ app }) => app !== "apps/worker")
          .map(({ name }) => name),
      ),
    ],
    entities: [...new Set([...entities, ...PLATFORM_ENTITIES])],
    routes: [...new Set([...routes, ...procedures, ...PLATFORM_ROUTES])],
  };
}
