/**
 * What the marks cannot say, with the parts that keep each thing. A line of a file
 * with comments is marked there instead: see the README.
 */

/** Whole files and folders. */
export const PATHS: Record<string, string> = {
  // API
  "apps/api": "api",
  "apps/api/openapi.json": "versioned",
  "apps/api/src/openapi.ts": "versioned",
  "apps/api/src/core/openapi": "versioned",
  // The generator offers REST while it is there.
  "apps/api/src/core/openapi/list-criteria.decorator.ts": "rest",
  "apps/api/src/core/http/rest-versioning.constants.ts": "versioned",
  "apps/api/src/core/http/version-neutral.ts": "versioned&mcp|versioned&trpc",
  "apps/api/test/openapi.e2e-spec.ts": "versioned",
  "apps/api/src/contexts/notes/transport/rest": "rest",
  "apps/api/test/notes-rest.e2e-spec.ts": "rest&notes",
  "apps/api/test/notes-trpc-rest.e2e-spec.ts": "rest&trpc&notes",
  "apps/api/test/notes-grpc-rest.e2e-spec.ts": "rest&grpc&notes",
  "apps/api/test/notes-traces.e2e-spec.ts": "rest&notes|grpc",
  "apps/api/test/traced-process.ts": "rest&notes|grpc",
  "apps/api/src/core/session": "web",
  "apps/api/src/core/config/session-config.ts": "web",
  "apps/api/src/core/config/session-config.spec.ts": "web",
  "apps/api/src/core/config/session-config-token.constants.ts": "web",
  "apps/api/test/session.e2e-spec.ts": "web",
  "apps/api/schema.graphql": "graphql",
  "apps/api/src/graphql-schema.ts": "graphql",
  "apps/api/src/core/graphql": "graphql",
  "apps/api/src/contexts/notes/transport/graphql": "graphql",
  "apps/api/test/graphql-schema.e2e-spec.ts": "graphql",
  "apps/api/test/notes-graphql.e2e-spec.ts": "graphql&notes",
  "apps/api/src/contexts/notes/transport/mcp": "mcp",
  "apps/api/test/notes-mcp.e2e-spec.ts": "mcp&notes",
  "apps/api/src/app-router.constants.ts": "trpc",
  "apps/api/src/contexts/notes/transport/trpc": "trpc",
  "apps/api/test/notes-trpc.e2e-spec.ts": "trpc&notes",
  "apps/api/src/core/grpc": "grpc",
  "apps/api/src/core/config/grpc-reflection.ts": "grpc",
  "apps/api/src/core/config/grpc-reflection.spec.ts": "grpc",
  "apps/api/src/contexts/notes/transport/grpc": "grpc",
  "apps/api/test/notes-grpc.e2e-spec.ts": "grpc",
  "apps/api/test/notes-grpc-authentication.e2e-spec.ts": "grpc",
  "apps/api/test/grpc-app.ts": "grpc",
  "apps/api/test/database-proxy.ts": "grpc",
  "apps/api/src/contexts/notes": "notes",
  "apps/api/test/notes-authentication.e2e-spec.ts":
    "notes&rest|notes&graphql|notes&mcp|notes&trpc",
  "apps/api/test/notes-metrics.e2e-spec.ts": "notes",
  "apps/api/test/notes-persistence.e2e-spec.ts": "notes",
  "apps/api/test/notes-seed.e2e-spec.ts": "notes",
  "apps/api/src/core/database/migrations/Migration20261223103011.ts": "notes",
  "apps/api/src/core/database/migrations/Migration20261226213630.ts": "notes",
  "apps/api/src/contexts/activity": "events&notes",
  "apps/api/src/contexts/notes/application/integration-events": "events",
  "apps/api/src/core/database/messaging-entities.constants.ts": "events",
  "apps/api/src/core/database/migrations/Migration20261227124258.ts": "events",
  "apps/api/test/messaging.e2e-spec.ts": "events&notes&rest",
  "apps/api/src/contexts/note-reports": "jobs",
  "apps/api/test/note-reports.e2e-spec.ts": "jobs",
  "apps/api/test/note-reports-traces.e2e-spec.ts": "jobs",
  "apps/api/src/core/config/redis-url.ts": "jobs|events",
  "apps/api/src/core/config/redis-url.spec.ts": "jobs|events",
  "apps/api/test/redis-proxy.ts": "jobs|events&notes&rest",

  // Worker
  "apps/worker": "worker",
  "apps/worker/src/contexts/heartbeat": "heartbeat",
  "apps/worker/src/core/database/migrations/Migration20261227112247.ts":
    "heartbeat",
  "apps/worker/test/heartbeat.e2e-spec.ts": "heartbeat",
  "apps/worker/test/heartbeat-shutdown.e2e-spec.ts": "heartbeat",
  "apps/worker/test/heartbeat-traces.e2e-spec.ts": "heartbeat",
  "apps/worker/src/contexts/note-reports": "jobs",
  "apps/worker/src/core/database/migrations/Migration20261227121006.ts": "jobs",
  "apps/worker/test/note-reports.e2e-spec.ts": "jobs",
  "apps/worker/test/note-reports-traces.e2e-spec.ts": "jobs",

  // Web app
  "apps/web": "web",
  "apps/e2e": "web",
  "apps/web/src/contexts/notes": "notes",
  "apps/web/src/app.spec.tsx": "notes",
  "apps/web/src/core/testing/fake-note-clients.ts": "notes",
  "apps/e2e/tests/notes.spec.ts": "notes",
  "apps/web/src/contexts/notes/api/rest": "web-rest",
  "apps/web/src/core/dependencies/http-client.ts": "web-rest",
  "apps/web/src/core/dependencies/http-client.spec.ts": "web-rest",
  "apps/web/src/contexts/notes/api/trpc": "web-trpc",
  "apps/web/src/core/dependencies/trpc-client.ts": "web-trpc",
  "apps/web/src/core/dependencies/trpc-client.spec.ts": "web-trpc",
  "apps/web/src/contexts/notes/api/graphql": "web-graphql",
  "apps/web/src/core/dependencies/graphql-client.ts": "web-graphql",
  "apps/web/src/core/dependencies/graphql-client.spec.ts": "web-graphql",
  "apps/web/src/core/api/graphql.types.ts": "web-graphql",
  "apps/web/codegen.yml": "web-graphql",

  // Infrastructure
  "infra/kubernetes": "kubernetes",
  ".github/scripts/check-kubernetes.sh": "kubernetes",
  "infra/kubernetes/base/api.yaml": "api",
  "infra/kubernetes/overlays/local/provider.yaml": "api",
  "infra/kubernetes/base/worker.yaml": "worker",
  "infra/kubernetes/base/web.yaml": "web",
  "infra/kubernetes/components": "jobs",
  "infra/kubernetes/overlays/local/services/redis.yaml": "redis",

  // Contracts
  "packages/contracts": "contracts",
  "packages/contracts/src/note-report": "jobs",
  "packages/contracts/src/notes": "grpc",
  "packages/contracts/src/generated": "grpc",
  "packages/contracts/proto": "grpc",

  // Generators
  "packages/context-generator/src/worker": "worker",
  "packages/context-generator/src/main.ts": "api",
  "packages/context-generator/src/cli.ts": "api",
  "packages/context-generator/src/cli.spec.ts": "api",
  "packages/context-generator/src/input/arguments.ts": "api",
  "packages/context-generator/src/input/arguments.spec.ts": "api",
  "packages/context-generator/src/templates": "api",
  "packages/context-generator/src/output/edits.ts": "api",
  "packages/context-generator/src/output/edits.spec.ts": "api",
  "packages/context-generator/src/output/imports.ts": "api",
  "packages/context-generator/src/output/imports.spec.ts": "api",
  "packages/context-generator/src/output/next-steps.ts": "api",

  // The template
  odd: "template",
  ".github/scripts/check-setup.sh": "template",
  "packages/setup": "setup",
  // They need the whole template.
  "packages/setup/src/cli.spec.ts": "template",
  "packages/setup/src/template.spec.ts": "template",
};

/** Keys of a JSON file without comments, such as `dependencies > graphql`. */
export const KEYS: Record<string, Record<string, string>> = {
  "package.json": {
    "scripts > openapi": "versioned&api",
    "scripts > graphql": "graphql",
    "scripts > proto": "grpc",
    "scripts > gen:context": "api",
    "scripts > gen:worker": "worker",
    "scripts > setup": "setup",
  },
  "apps/api/package.json": {
    exports: "trpc",
    "scripts > openapi": "versioned",
    "scripts > graphql": "graphql",
    "dependencies > @apollo/server": "graphql",
    "dependencies > @as-integrations/express5": "graphql",
    "dependencies > @nestjs/apollo": "graphql",
    "dependencies > @nestjs/graphql": "graphql",
    "dependencies > graphql": "graphql",
    "dependencies > graphql-query-complexity": "graphql",
    "dependencies > @modelcontextprotocol/sdk": "mcp",
    "dependencies > @trpc/server": "trpc",
    "dependencies > @grpc/grpc-js": "grpc",
    "dependencies > @grpc/proto-loader": "grpc",
    "dependencies > @grpc/reflection": "grpc",
    "dependencies > grpc-health-check": "grpc",
    "dependencies > @nestjs/microservices": "grpc",
    "dependencies > @opentelemetry/instrumentation": "grpc",
    "dependencies > @opentelemetry/instrumentation-grpc": "grpc",
    "dependencies > @nestjs/swagger": "versioned",
    "dependencies > @repo/contracts": "contracts",
    "dependencies > bullmq": "jobs|events",
    "dependencies > ioredis": "jobs|events",
    "devDependencies > @trpc/client": "trpc",
    "devDependencies > eventsource": "trpc",
    "devDependencies > @apidevtools/swagger-parser": "versioned",
    "devDependencies > ajv": "versioned",
    "devDependencies > ajv-formats": "versioned",
  },
  "apps/worker/package.json": {
    "dependencies > @repo/contracts": "jobs",
  },
  "apps/web/package.json": {
    "scripts > graphql": "web-graphql",
    "dependencies > @trpc/client": "web-trpc",
    "devDependencies > @trpc/server": "web-trpc",
    "devDependencies > @repo/api": "web-trpc",
    "devDependencies > @graphql-codegen/cli": "web-graphql",
    "devDependencies > @graphql-codegen/typescript-operations": "web-graphql",
    "devDependencies > graphql": "web-graphql",
  },
  "apps/web/src/shared/i18n/en.json": {
    "errors > NOTE_NOT_FOUND": "notes",
  },
  "apps/web/src/shared/i18n/es.json": {
    "errors > NOTE_NOT_FOUND": "notes",
  },
  "packages/contracts/package.json": {
    "exports > ./note-report": "jobs",
    "exports > ./notes": "grpc",
    "scripts > proto": "grpc",
    "dependencies > @grpc/grpc-js": "grpc",
    "dependencies > @grpc/proto-loader": "grpc",
    "dependencies > zod": "jobs",
    "devDependencies > @types/node": "grpc",
  },
};

/** The tables of a snapshot of MikroORM, by the start of its path. */
export const TABLES: Record<string, Record<string, string>> = {
  "apps/api/src/core/database/migrations/.snapshot-": {
    note: "notes",
    activity: "events&notes",
    dead_letter_messages: "events",
    inbox_messages: "events",
    outbox_messages: "events",
  },
  "apps/worker/src/core/database/migrations/.snapshot-": {
    heartbeat: "heartbeat",
    note_report: "jobs",
  },
};

interface IText {
  paths: string[];
  text: string;
  /** What is written instead. Nothing by default. */
  by?: string;
  /** The text is changed without these parts. */
  keptBy: string;
}

/** Parts of a line without comments. Each file must have the text. */
export const TEXTS: IText[] = [
  {
    paths: ["apps/api/package.json"],
    text: "REDIS_URL=redis://unused ",
    keptBy: "jobs|events",
  },
  {
    paths: ["packages/contracts/package.json"],
    text: '"dist",\n    "proto"',
    by: '"dist"',
    keptBy: "grpc",
  },
  {
    paths: ["packages/contracts/tsconfig.json"],
    text: '"types": ["node"]',
    by: '"types": []',
    keptBy: "grpc",
  },
  {
    paths: [
      "apps/api/docker-compose.yml",
      "apps/api/test/fake-provider.ts",
      "infra/kubernetes/overlays/local/provider.yaml",
    ],
    text: "notes.read notes.write note-reports.write",
    keptBy: "notes",
  },
  {
    paths: ["apps/api/docker-compose.yml"],
    text: '"scope": "notes.read"',
    by: '"scope": ""',
    keptBy: "notes",
  },
  {
    paths: [
      "apps/api/docker-compose.yml",
      "apps/api/test/fake-provider.ts",
      "infra/kubernetes/overlays/local/provider.yaml",
    ],
    text: " note-reports.write",
    keptBy: "jobs",
  },
  // A route of its own, or the layout would not show at `/`.
  {
    paths: ["apps/web/src/app.tsx"],
    text: "<NoteListScreen />",
    by: "null",
    keptBy: "notes",
  },
  // The request that the test of the web app answers with a 401.
  {
    paths: ["apps/e2e/tests/notes.spec.ts"],
    text: "**/api/v1/notes?*",
    by: "**/api/trpc/notes.findByCriteria?*",
    keptBy: "!web|web-rest|web-graphql",
  },
  {
    paths: ["apps/e2e/tests/notes.spec.ts"],
    text: "**/api/v1/notes?*",
    by: "**/api/graphql",
    keptBy: "!web|web-rest|web-trpc",
  },
  // The version of the images is in the first one.
  {
    paths: ["infra/kubernetes/overlays/local/kustomization.yaml"],
    text: "-worker\n    newTag: *version",
    by: "-worker\n    newTag: &version local",
    keptBy: "api",
  },
  {
    paths: ["infra/kubernetes/overlays/example/kustomization.yaml"],
    text: "repository-worker\n    newTag: *version",
    by: 'repository-worker\n    newTag: &version "1.2.0"',
    keptBy: "api",
  },
];

/**
 * Services of the local compose files that change of file when their app is gone.
 * In the template each one is in a single file, because both run at once.
 */
export const SERVICES = [
  {
    service: "postgres",
    from: "apps/api/docker-compose.yml",
    to: "apps/worker/docker-compose.yml",
    movedWhen: "worker&!api",
  },
  {
    service: "redis",
    from: "apps/worker/docker-compose.yml",
    to: "apps/api/docker-compose.yml",
    movedWhen: "events&!worker",
  },
];

/** The variables of the examples of the environment, which carry no marks. */
export const VARIABLES: Record<string, string> = {
  GRPC_PORT: "grpc",
  GRPC_REFLECTION: "grpc",
  AUTH_CLIENT_ID: "web",
  AUTH_CLIENT_SECRET: "web",
  AUTH_REDIRECT_URI: "web",
  AUTH_SCOPE: "web",
  REDIS_URL: "jobs|events",
};
