import { file, lines, when, type IContext } from "./context.ts";
import type { IBody } from "../../output/imports.ts";

interface IGroup {
  name: string;
  items: string[];
}

const declare = ({ name, items }: IGroup) =>
  `const ${name} = [\n${lines(items, (item) => `  ${item},`)}\n];\n`;

const spread = (property: string, groups: IGroup[]) =>
  when(
    groups.length > 0,
    `  ${property}: [${groups.map(({ name }) => `...${name}`).join(", ")}],\n`,
  );

export function moduleTemplate(context: IContext): IBody {
  const { dir, entity, has, uses, commands, finds } = context;
  const { pascal: E, constant } = entity;
  const operations = (["create", "update", "delete"] as const).filter(has);
  const Operation = { create: "Create", update: "Update", delete: "Delete" };
  const group = (name: string, items: (string | false)[]): IGroup => ({
    name,
    items: items.filter((item): item is string => item !== false),
  });
  const provide = (token: string, implementation: string) =>
    `{ provide: ${constant}_${token}_TOKEN, useClass: ${E}${implementation} }`;

  const imports = [
    group("INFRASTRUCTURE_MODULES", [
      "MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES)",
    ]),
    group("CORE_MODULES", [
      finds &&
        `// The status of each exception, for all the transports.
  HttpErrorsModule.forFeature({ ${constant}_NOT_FOUND: 404 })`,
    ]),
  ];
  const controllers = [
    group("REST_CONTROLLERS", [uses("rest") && `${E}Controller`]),
  ];
  const providers = [
    group(
      "COMMAND_HANDLERS",
      operations.map((operation) => `${E}${Operation[operation]}Handler`),
    ),
    group("QUERY_HANDLERS", [has("search") && `${E}FindByCriteriaHandler`]),
    group("APPLICATION_SERVICES", [finds && `Assert${E}ExistsService`]),
    group("DOMAIN_BUILDERS", [
      commands && provide("BUILDER_FACTORY", "BuilderFactory"),
    ]),
    group("INFRASTRUCTURE_MAPPERS", [`${E}Mapper`]),
    group("INFRASTRUCTURE_REPOSITORIES", [
      commands && provide("WRITE_REPOSITORY", "WriteMikroOrmRepository"),
      has("search") && provide("READ_REPOSITORY", "ReadMikroOrmRepository"),
    ]),
    group("REST_PROVIDERS", [
      uses("rest") &&
        (has("create") || has("update") || has("search")) &&
        `${E}RestMapper`,
    ]),
    group("GRAPHQL_PROVIDERS", [uses("graphql") && `${E}Resolver`]),
    group("MCP_PROVIDERS", [uses("mcp") && `${E}McpMapper`]),
    group("MCP_TOOLS", [
      ...operations.map(
        (operation) => uses("mcp") && `${E}${Operation[operation]}Tool`,
      ),
      uses("mcp") && has("search") && `${E}FindByCriteriaTool`,
    ]),
    group("TRPC_PROVIDERS", [
      uses("trpc") && `${E}TrpcMapper`,
      uses("trpc") && `${E}Router`,
    ]),
  ];
  const used = (groups: IGroup[]) =>
    groups.filter(({ items }) => items.length > 0);
  const entities = group("INFRASTRUCTURE_ENTITIES", [`${E}Entity`]);
  const declared = [entities, ...used([...providers.slice(0, 6), ...imports])];
  const transports = used([...controllers, ...providers.slice(6)]);

  return file(
    `${dir}/${context.context.kebab}.module.ts`,
    `${[...declared, ...transports].map(declare).join("\n")}
${when(uses("rest") || uses("graphql") || uses("mcp") || uses("trpc"), "// Each transport has its own constants, so it can be removed alone.\n")}@Module({
${spread("imports", used(imports))}${spread("controllers", used(controllers))}${spread("providers", used(providers))}})
export class ${context.context.pascal}Module {}
`,
  );
}
