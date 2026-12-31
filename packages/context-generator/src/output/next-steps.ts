import type { IModel } from "../model/model.ts";

export function nextSteps({
  context,
  plural,
  operations,
  web,
}: IModel): string {
  const permissions = [
    ...(operations.includes("search") ? [`${plural.kebab}.read`] : []),
    ...(operations.some((operation) => operation !== "search")
      ? [`${plural.kebab}.write`]
      : []),
  ];
  return `Created the context "${context.kebab}". Next:

1. Create its migration, read it and apply it:
     pnpm --filter @repo/api db:migration:create
     pnpm --filter @repo/api db:migrate
2. Recreate the local provider, which gives the new permissions:
     docker compose -f apps/api/docker-compose.yml up -d --wait --force-recreate provider
3. In your real provider, add: ${permissions.join(", ")}
4. Start the apps: pnpm dev
${
  web === undefined
    ? ""
    : `5. Translate the names of the entity and of its fields, which are as you wrote
   them, in apps/web/src/contexts/${context.kebab}/i18n/es.json
6. Open http://localhost:5173/${plural.kebab}
`
}`;
}
