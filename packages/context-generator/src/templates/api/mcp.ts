import { filterType, filterable } from "./application.ts";
import {
  file,
  first,
  lines,
  values,
  when,
  type IContext,
  type IFieldContext,
} from "./context.ts";
import { mapperClass, mapperSpec, updateNotes, zodType } from "./rest.ts";
import type { IBody } from "../../output/imports.ts";

/** What the model reads about a field: its limits, from the value object. */
function description(field: IFieldContext): string {
  const { type, min, max, vo } = field;
  const low = min !== undefined && min > 1 ? `\${${vo}.MIN_LENGTH}` : min;
  switch (type) {
    case "string":
      if (max !== undefined) {
        return min
          ? `${low} to \${${vo}.MAX_LENGTH} characters`
          : `Up to \${${vo}.MAX_LENGTH} characters`;
      }
      return min ? `At least ${low} characters` : "";
    case "integer":
      return `An integer from \${${vo}.MIN} to \${${vo}.MAX}`;
    case "number":
      if (min !== undefined && max !== undefined) {
        return `From \${${vo}.MIN} to \${${vo}.MAX}`;
      }
      if (min !== undefined) return `\${${vo}.MIN} or more`;
      return max === undefined ? "" : `\${${vo}.MAX} or less`;
    case "boolean":
      return "";
    case "date":
      return "Date and time with its offset, ISO 8601";
  }
}

const describedBy = (text: string) =>
  text === ""
    ? ""
    : `.describe(${text.includes("${") ? `\`${text}\`` : JSON.stringify(text)})`;

const filterSchema = (context: IContext) => `z.strictObject({
  filters: z
    .array(
      z.strictObject({
        field: z.enum(Object.keys(${context.entity.constant}_FILTER_FIELDS)),
        operator: z.enum(FILTER_OPERATOR),
        value: z.union([z.string(), z.array(z.string()).min(1)]),
      }),
    )
    .optional(),
  sorts: z
    .array(
      z.strictObject({
        field: z.enum(Object.keys(${context.entity.constant}_FILTER_FIELDS)),
        direction: z.enum(SORT_DIRECTION),
      }),
    )
    .optional(),
  pagination: z
    .strictObject({
      page: z.int().optional(),
      pageSize: z.int().optional(),
    })
    .optional(),
})`;

/** The schema of the criteria, with a note on what to write in a value. */
export function criteriaSchema(context: IContext, described: boolean): string {
  const texts = filterable(context).some(
    (field) =>
      filterType(field) === "number" || filterType(field) === "boolean",
  );
  const schema = filterSchema(context);
  const value = "value: z.union([z.string(), z.array(z.string()).min(1)]),";
  if (!described) return schema;
  const note = `A list only with \`in\`${when(texts, "; numbers and booleans are text")}; dates are ISO 8601`;
  return schema.replace(
    value,
    `value: z
          .union([z.string(), z.array(z.string()).min(1)])
          .describe(${JSON.stringify(note)}),`,
  );
}
export function idDtos(
  context: IContext,
  root: string,
  protocol: "mcp" | "trpc",
): IBody[] {
  const { entity, fields, has } = context;
  const { pascal: E, kebab } = entity;
  const Protocol = protocol === "mcp" ? "Mcp" : "Trpc";
  const dto = (name: string, body: string) =>
    file(
      `${root}/dtos/${name}-${protocol}-response/${name}-${protocol}.response.dto.ts`,
      body,
    );
  return [
    ...(["create", "update", "delete"] as const).filter(has).map((operation) =>
      dto(
        `${kebab}-${operation}d`,
        `export class ${E}${operation.charAt(0).toUpperCase()}${operation.slice(1)}d${Protocol}ResponseDto {
  id!: string;
}
`,
      ),
    ),
    ...(has("search")
      ? [
          dto(
            kebab,
            `export class ${E}${Protocol}ResponseDto {
  id!: string;
${lines(fields, (field) => `  ${field.name}!: ${field.ts}${when(field.optional, " | null")};`)}
  createdAt!: string;
  version!: number;
}
`,
          ),
          dto(
            `${kebab}-page`,
            `export class ${E}Page${Protocol}ResponseDto {
  items!: ${E}${Protocol}ResponseDto[];
  total!: number;
  page!: number;
  pageSize!: number;
}
`,
          ),
        ]
      : []),
  ];
}

interface ITool {
  action: "create" | "update" | "delete" | "find-by-criteria";
  schema: string;
  spec: string;
}

export function mcpTemplates(context: IContext): IBody[] {
  const { dir, entity, one, many, fields, has } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const root = `${dir}/transport/mcp`;
  const operations = context.model.operations;
  const required = fields.filter(({ optional }) => !optional);
  const id = `id: z.string().describe("Id of the ${entity.words}")`;
  const write = (field: IFieldContext, update: boolean) => {
    const text = describedBy(
      update
        ? [description(field), "Unchanged if left out"]
            .filter(Boolean)
            .join(". ")
        : description(field),
    );
    const nullable = when(field.optional, ".nullable()");
    const optional = when(update || field.optional, ".optional()");
    return `  ${field.name}: ${zodType(field)}${nullable}${optional}${text},`;
  };
  const changed = fields[0]!;
  const tools: ITool[] = [];

  const commandSpec = (
    action: "create" | "update" | "delete",
    tool: string,
    schemaRequired: string[],
    args: string,
    invalid: string,
  ) => `describe("${tool}", () => {
  const id = "01890a5d-ac96-774b-bcce-b302099a8057";
  const dispatch = vi.fn().mockResolvedValue({ id });
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new ${tool}(new ${E}McpMapper()));
  const args = ${args};

  beforeEach(() => vi.clearAllMocks());

  it("advertises the JSON schema of its arguments", () => {
    expect(registry.list()).toEqual([
      expect.objectContaining({
        name: "${kebab}-${action}",
        inputSchema: expect.objectContaining({
          type: "object"${when(schemaRequired.length > 0, `,\n          required: ${JSON.stringify(schemaRequired)}`)},
        }),
      }),
    ]);
  });

  it("dispatches the command and answers its result", async () => {
    await expect(registry.dispatch("${kebab}-${action}", args)).resolves.toBe(
      JSON.stringify({ id }),
    );

    expect(dispatch.mock.calls[0]![0]).toBeInstanceOf(${E}${action.charAt(0).toUpperCase()}${action.slice(1)}Command);
  });

  it("dispatches nothing on invalid arguments", async () => {
    await expect(
      registry.dispatch("${kebab}-${action}", ${invalid}),
    ).rejects.toThrow(InvalidRequestException);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("answers no field added to the result", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(registry.dispatch("${kebab}-${action}", args)).resolves.toBe(
      JSON.stringify({ id }),
    );
  });
});
`;

  if (has("create")) {
    tools.push({
      action: "create",
      schema: `export const ${e}CreateSchema = z.strictObject({
${lines(fields, (field) => write(field, false))}
});
`,
      spec: commandSpec(
        "create",
        `${E}CreateTool`,
        required.map(({ name }) => name),
        `{
${values(fields, first)}
  }`,
        "{ nope: true }",
      ),
    });
  }
  if (has("update")) {
    tools.push({
      action: "update",
      schema: `/** ${updateNotes(fields)}. */
export const ${e}UpdateSchema = z.strictObject({
  ${id},
${lines(fields, (field) => write(field, true))}
});
`,
      spec: commandSpec(
        "update",
        `${E}UpdateTool`,
        ["id"],
        `{ id, ${changed.name}: ${JSON.stringify(changed.sample.a)} }`,
        "{}",
      ),
    });
  }
  if (has("delete")) {
    tools.push({
      action: "delete",
      schema: `export const ${e}DeleteSchema = z.strictObject({
  ${id},
});
`,
      spec: commandSpec("delete", `${E}DeleteTool`, ["id"], "{ id }", "{}"),
    });
  }

  const commandTool = (action: "create" | "update" | "delete") => {
    const Action = action.charAt(0).toUpperCase() + action.slice(1);
    const Name = `${e}${Action}Schema`;
    const does = {
      create: `Creates ${one} and returns its id`,
      update: `Changes ${one} and returns its id`,
      delete: `Deletes ${one} and returns its id`,
    }[action];
    return `@RequirePermissions(${constant}_PERMISSIONS.write)
@McpTool()
export class ${E}${Action}Tool implements IMcpTool<I${E}${Action}Result> {
  readonly name = "${kebab}-${action}";
  readonly description = "${does}";
  readonly inputSchema = z.toJSONSchema(${Name}) as { type: "object" };

  constructor(private readonly mapper: ${E}McpMapper) {}

  async createMessage(input: unknown): Promise<${E}${Action}Command> {
    return new ${E}${Action}Command(await validateInput(${Name}, input));
  }

  serializeResult(result: I${E}${Action}Result): string {
    return JSON.stringify(this.mapper.to${Action}dResponse(result));
  }
}
`;
  };

  if (has("search")) {
    tools.push({
      action: "find-by-criteria",
      schema: `export const ${e}FindByCriteriaSchema = ${criteriaSchema(context, true)};
`,
      spec: `const found = new ${E}ViewModel({
  id: "1",
${values(fields, first, "date")}
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 1,
});
const page = new PaginatedResult([found], 1, 1, 20);

describe("${E}FindByCriteriaTool", () => {
  const ask = vi.fn().mockResolvedValue(page);
  const registry = new McpToolRegistry(
    {} as ICommandBus,
    { ask } as unknown as IQueryBus,
  );
  registry.register(new ${E}FindByCriteriaTool(new ${E}McpMapper()));

  beforeEach(() => vi.clearAllMocks());

  it("asks with the criteria of its arguments", async () => {
    const answer = await registry.dispatch("${kebab}-find-by-criteria", {
      filters: [{ field: "createdAt", operator: "lt", value: "2026-01-02" }],
      pagination: { pageSize: 5 },
    });

    expect(JSON.parse(answer as string)).toEqual({
      items: [
        {
          id: "1",
${values(fields, first)}
          createdAt: "2026-01-02T03:04:05.000Z",
          version: 1,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    expect(ask.mock.calls[0]![0].criteria).toMatchObject({
      filters: [
        { field: "createdAt", operator: "lt", value: new Date("2026-01-02") },
      ],
      pagination: { page: 1, pageSize: 5 },
    });
  });

  it.each([
    { pageSize: 3 },
    { pagination: { size: 3 } },
    { filters: "createdAt" },
    { filters: [{ field: "createdAt", operator: "like", value: "a" }] },
  ])("asks nothing on %j", async (input) => {
    await expect(
      registry.dispatch("${kebab}-find-by-criteria", input),
    ).rejects.toThrow(InvalidRequestException);
    expect(ask).not.toHaveBeenCalled();
  });

  it("answers no field added to the view model", async () => {
    const extended = Object.assign(new ${E}ViewModel(found), { secret: "s" });
    ask.mockResolvedValueOnce(new PaginatedResult([extended], 1, 1, 20));

    await expect(
      registry.dispatch("${kebab}-find-by-criteria", {}),
    ).resolves.not.toContain("secret");
  });
});
`,
    });
  }

  const findTool = `@RequirePermissions(${constant}_PERMISSIONS.read)
@McpTool()
export class ${E}FindByCriteriaTool implements IMcpTool<
  PaginatedResult<${E}ViewModel>
> {
  readonly name = "${kebab}-find-by-criteria";
  readonly description = "Finds ${many}, paginated (20 by default, 100 at most)";
  readonly inputSchema = z.toJSONSchema(${e}FindByCriteriaSchema) as {
    type: "object";
  };

  private readonly options = {
    fields: new FilterFieldRegistry(${constant}_FILTER_FIELDS),
    defaultPageSize: DEFAULT_PAGE_SIZE,
    maxPageSize: MAX_PAGE_SIZE,
  };

  constructor(private readonly mapper: ${E}McpMapper) {}

  async createMessage(input: unknown): Promise<${E}FindByCriteriaQuery> {
    const args = await validateInput(${e}FindByCriteriaSchema, input);
    return new ${E}FindByCriteriaQuery({
      criteria: toCriteria(args, this.options),
    });
  }

  serializeResult(result: PaginatedResult<${E}ViewModel>): string {
    return JSON.stringify(this.mapper.toPageResponse(result));
  }
}
`;

  const mapper = `${root}/mappers/${kebab}-mcp/${kebab}-mcp.mapper`;
  return [
    ...idDtos(context, root, "mcp"),
    file(`${mapper}.ts`, mapperClass(context, "Mcp", operations), [
      `${E}ViewModel`,
      "PaginatedResult",
    ]),
    file(`${mapper}.spec.ts`, mapperSpec(context, `${E}McpMapper`, operations)),
    ...tools.flatMap(({ action, schema, spec }) => {
      const name = `${kebab}-${action}`;
      const tool = `${root}/tools/${name}/${name}.tool`;
      return [
        file(`${root}/schemas/${name}/${name}.schema.ts`, schema),
        file(
          `${tool}.ts`,
          action === "find-by-criteria" ? findTool : commandTool(action),
          ["PaginatedResult", `${E}ViewModel`],
        ),
        file(`${tool}.spec.ts`, spec, ["ICommandBus", "IQueryBus"]),
      ];
    }),
  ];
}
