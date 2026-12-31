import {
  appRouterEdit,
  contextsModuleEdit,
  scopeEdits,
} from "../../output/edits.ts";
import { importAll, type IBody } from "../../output/imports.ts";
import type { IGeneration, IModel } from "../../model/model.ts";
import { applicationTemplates } from "./application.ts";
import { toContext } from "./context.ts";
import { domainTemplates } from "./domain.ts";
import { e2eTemplates } from "./e2e.ts";
import { graphqlTemplates } from "./graphql.ts";
import { infrastructureTemplates } from "./infrastructure.ts";
import { mcpTemplates } from "./mcp.ts";
import { moduleTemplate } from "./module.ts";
import { restTemplates } from "./rest.ts";
import { API_SYMBOLS, GRAPHQL_SYMBOLS } from "./symbols.ts";
import { trpcTemplates } from "./trpc.ts";

/** The files of a context of the api, and the edits of the ones that exist. */
export function apiTemplates(model: IModel): IGeneration {
  const context = toContext(model);
  const bodies: IBody[] = [
    ...domainTemplates(context),
    ...applicationTemplates(context),
    ...infrastructureTemplates(context),
    ...(context.uses("rest") ? restTemplates(context) : []),
    ...(context.uses("graphql") ? graphqlTemplates(context) : []),
    ...(context.uses("mcp") ? mcpTemplates(context) : []),
    ...(context.uses("trpc") ? trpcTemplates(context) : []),
    moduleTemplate(context),
    ...e2eTemplates(context),
  ];
  const { entity, plural } = model;
  const permission = (name: string) => `${plural.kebab}.${name}`;
  const router = `${entity.pascal}Router`;
  return {
    files: importAll(bodies, API_SYMBOLS, { graphql: GRAPHQL_SYMBOLS }),
    edits: [
      contextsModuleEdit(model.context),
      ...(context.uses("trpc")
        ? [
            appRouterEdit(
              plural.camel,
              router,
              `./contexts/${model.context.kebab}/transport/trpc/routers/${entity.kebab}/${entity.kebab}.router`,
            ),
          ]
        : []),
      ...scopeEdits(
        context.has("search") ? [permission("read")] : [],
        context.commands ? [permission("write")] : [],
      ),
    ],
  };
}
