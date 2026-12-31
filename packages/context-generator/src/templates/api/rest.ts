import {
  file,
  first,
  lines,
  values,
  when,
  type IContext,
  type IFieldContext,
} from "./context.ts";
import { literal } from "./samples.ts";
import type { IBody } from "../../output/imports.ts";

/** The zod type of a field in the body of a request. */
export const zodType = (field: IFieldContext) => `z.${field.ts}()`;

export const createShape = (fields: IFieldContext[]) =>
  lines(
    fields,
    (field) =>
      `  ${field.name}: ${zodType(field)}${when(field.optional, ".nullable().optional()")},`,
  );

export const updateShape = (fields: IFieldContext[]) =>
  lines(
    fields,
    (field) =>
      `  ${field.name}: ${zodType(field)}${when(field.optional, ".nullable()")}.optional(),`,
  );

/** The comment of a schema that changes some fields. */
export const updateNotes = (fields: IFieldContext[]) =>
  `A field left out does not change${when(
    fields.some(({ optional }) => optional),
    ", `null` clears an optional one",
  )}`;

/** `name: type;` of each field, in the response of a transport. */
export const responseProperties = (fields: IFieldContext[]) =>
  lines(
    fields,
    (field) =>
      `  ${field.name}!: ${field.ts}${when(field.optional, " | null")};`,
  );

const apiProperty = ({ type, optional }: IFieldContext) => {
  const options = {
    string: optional ? ["type: String"] : [],
    integer: ['type: "integer"'],
    number: optional ? ["type: Number"] : [],
    boolean: optional ? ["type: Boolean"] : [],
    date: [...(optional ? ["type: String"] : []), 'format: "date-time"'],
  }[type];
  if (optional) options.push("nullable: true");
  return options.length === 0 ? "" : `{ ${options.join(", ")} }`;
};

/** A field of the view model, as a response writes it. */
export const responseValue = (source: string, field: IFieldContext) => {
  if (field.type !== "date") return `${source}.${field.name}`;
  return field.optional
    ? `${source}.${field.name}?.toISOString() ?? null`
    : `${source}.${field.name}.toISOString()`;
};

/** The spec of a mapper, which every transport with DTOs has. */
export function mapperSpec(
  context: IContext,
  name: string,
  operations: ("create" | "search" | "update" | "delete")[],
): string {
  const { entity, fields } = context;
  const E = entity.pascal;
  return `const fields = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
${values(fields, first)}
  version: 2,
};
${when(
  operations.includes("search"),
  `const createdAt = "2026-01-02T03:04:05.000Z";
const model = {
  ...fields,
${lines(
  fields.filter(({ type }) => type === "date"),
  (field) => `  ${field.name}: new Date(${literal(field.sample.a)}),`,
)}
  createdAt: new Date(createdAt),
};
const found = new ${E}ViewModel(model);
const extended = Object.assign(new ${E}ViewModel(model), { secret: "secret" });
const response = { ...fields, createdAt };
`,
)}
describe("${name}", () => {
  const mapper = new ${name}();
${when(
  operations.includes("search"),
  `
  it("builds the response of ${context.one}", () => {
    expect(mapper.toResponse(found)).toEqual(response);
  });

  it("builds the response of a page", () => {
    expect(
      mapper.toPageResponse(new PaginatedResult([found], 21, 2, 20)),
    ).toEqual({ items: [response], total: 21, page: 2, pageSize: 20 });
  });

  it("leaves out a field added to the view model", () => {
    expect(mapper.toResponse(extended)).toEqual(response);
    expect(
      mapper.toPageResponse(new PaginatedResult([extended], 1, 1, 20)),
    ).toEqual({ items: [response], total: 1, page: 1, pageSize: 20 });
  });
`,
)}${(["create", "update", "delete"] as const)
    .filter((operation) => operations.includes(operation))
    .map(
      (operation) => `
  it("builds the response of a ${operation}d ${entity.words}", () => {
    expect(
      mapper.to${operation.charAt(0).toUpperCase()}${operation.slice(1)}dResponse({ id: fields.id, ...{ secret: "s" } }),
    ).toEqual({ id: fields.id });
  });
`,
    )
    .join("")}});
`;
}

/** The methods of a mapper, with the response classes of its transport. */
export function mapperClass(
  context: IContext,
  protocol: "Rest" | "Mcp" | "Trpc",
  operations: ("create" | "search" | "update" | "delete")[],
): string {
  const { entity, fields } = context;
  const E = entity.pascal;
  const methods = [
    ...(operations.includes("search")
      ? [
          `  toResponse(${entity.camel}: ${E}ViewModel): ${E}${protocol}ResponseDto {
    return {
      id: ${entity.camel}.id,
${lines(fields, (field) => `      ${field.name}: ${responseValue(entity.camel, field)},`)}
      createdAt: ${entity.camel}.createdAt.toISOString(),
      version: ${entity.camel}.version,
    };
  }`,
          `  toPageResponse(
    page: PaginatedResult<${E}ViewModel>,
  ): ${E}Page${protocol}ResponseDto {
    return {
      items: page.items.map((${entity.camel}) => this.toResponse(${entity.camel})),
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
    };
  }`,
        ]
      : []),
    ...(["create", "update", "delete"] as const)
      .filter((operation) => operations.includes(operation))
      .map((operation) => {
        const Operation =
          operation.charAt(0).toUpperCase() + operation.slice(1);
        return `  to${Operation}dResponse(result: I${E}${Operation}Result): ${E}${Operation}d${protocol}ResponseDto {
    return { id: result.id };
  }`;
      }),
  ];
  return `@Injectable()
export class ${E}${protocol}Mapper {
${methods.join("\n\n")}
}
`;
}

export function restTemplates(context: IContext): IBody[] {
  const { dir, entity, plural, fields, has, commands } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const root = `${dir}/transport/rest`;
  const operations = context.model.operations;
  const mapped = operations.filter((operation) => operation !== "delete");
  const hasMapper = mapped.length > 0;
  const filesOf: IBody[] = [];
  const dto = (name: string, body: string) =>
    filesOf.push(
      file(`${root}/dtos/${name}-response/${name}.response.dto.ts`, body),
    );
  const request = (name: string, body: string) =>
    filesOf.push(
      file(`${root}/dtos/${name}-request/${name}.request.dto.ts`, body),
    );
  const idDto = (done: string) =>
    dto(
      `${kebab}-${done}-rest`,
      `export class ${E}${done.charAt(0).toUpperCase()}${done.slice(1)}RestResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;
}
`,
    );

  if (has("create")) {
    idDto("created");
    request(
      `${kebab}-create-rest`,
      `/** The shape of the body; the domain owns the rules of each value. */
export const ${e}CreateRestRequestSchema = z.object({
${createShape(fields)}
});
`,
    );
  }
  if (has("update")) {
    idDto("updated");
    request(
      `${kebab}-update-rest`,
      `/** ${updateNotes(fields)}; the domain owns the rules of each value. */
export const ${e}UpdateRestRequestSchema = z.object({
${updateShape(fields)}
});
`,
    );
  }
  if (has("search")) {
    dto(
      `${kebab}-rest`,
      `export class ${E}RestResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

${fields
  .map(
    (field) => `  @ApiProperty(${apiProperty(field)})
  ${field.name}!: ${field.ts}${when(field.optional, " | null")};
`,
  )
  .join("\n")}
  @ApiProperty({ format: "date-time" })
  createdAt!: string;

  @ApiProperty({ type: "integer" })
  version!: number;
}
`,
    );
    dto(
      `${kebab}-page-rest`,
      `export class ${E}PageRestResponseDto {
  @ApiProperty({ type: [${E}RestResponseDto] })
  items!: ${E}RestResponseDto[];

  @ApiProperty({ type: "integer" })
  total!: number;

  @ApiProperty({ type: "integer" })
  page!: number;

  @ApiProperty({ type: "integer" })
  pageSize!: number;
}
`,
    );
  }
  if (hasMapper) {
    const path = `${root}/mappers/${kebab}-rest/${kebab}-rest.mapper`;
    filesOf.push(
      file(`${path}.ts`, mapperClass(context, "Rest", mapped), [
        `${E}ViewModel`,
        "PaginatedResult",
      ]),
      file(`${path}.spec.ts`, mapperSpec(context, `${E}RestMapper`, mapped)),
    );
  }

  const methods = [
    ...(has("create")
      ? [
          `  @RequirePermissions(${constant}_PERMISSIONS.write)
  @Post()
  @ApiCreatedResponse({ type: ${E}CreatedRestResponseDto })
  @ApiProblems(400, 401, 403, 413, 415, 503)
  async create(
    @Body({ schema: ${e}CreateRestRequestSchema })
    body: z.infer<typeof ${e}CreateRestRequestSchema>,
  ): Promise<${E}CreatedRestResponseDto> {
    return this.mapper.toCreatedResponse(
      await this.commandBus.dispatch(new ${E}CreateCommand(body)),
    );
  }`,
        ]
      : []),
    ...(has("update")
      ? [
          `  @RequirePermissions(${constant}_PERMISSIONS.write)
  @Patch(":id")
  @ApiOkResponse({ type: ${E}UpdatedRestResponseDto })
  @ApiProblems(400, 401, 403, 404, 409, 413, 415, 503)
  async update(
    @Param("id") id: string,
    @Body({ schema: ${e}UpdateRestRequestSchema })
    body: z.infer<typeof ${e}UpdateRestRequestSchema>,
  ): Promise<${E}UpdatedRestResponseDto> {
    return this.mapper.toUpdatedResponse(
      await this.commandBus.dispatch(new ${E}UpdateCommand({ ...body, id })),
    );
  }`,
        ]
      : []),
    ...(has("delete")
      ? [
          `  @RequirePermissions(${constant}_PERMISSIONS.write)
  @Delete(":id")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 404, 409, 503)
  async delete(@Param("id") id: string): Promise<void> {
    await this.commandBus.dispatch(new ${E}DeleteCommand({ id }));
  }`,
        ]
      : []),
    ...(has("search")
      ? [
          `  @RequirePermissions(${constant}_PERMISSIONS.read)
  @Get()
  @ApiOkResponse({ type: ${E}PageRestResponseDto })
  @ApiProblems(400, 401, 403, 503)
  async find(
    @ListCriteria({
      fields: ${constant}_FILTER_FIELDS,
      defaultPageSize: DEFAULT_PAGE_SIZE,
      maxPageSize: MAX_PAGE_SIZE,
    })
    criteria: Criteria,
  ): Promise<${E}PageRestResponseDto> {
    return this.mapper.toPageResponse(
      await this.queryBus.ask(new ${E}FindByCriteriaQuery({ criteria })),
    );
  }`,
        ]
      : []),
  ];
  const parameters = [
    ...(commands
      ? ["    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,"]
      : []),
    ...(has("search")
      ? ["    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,"]
      : []),
    ...(hasMapper ? [`    private readonly mapper: ${E}RestMapper,`] : []),
  ];
  const controller = `${root}/controllers/${kebab}/${kebab}.controller`;
  filesOf.push(
    file(
      `${controller}.ts`,
      `@ApiBearerAuth()
@Controller("${plural.kebab}")
export class ${E}Controller {
  constructor(
${parameters.join("\n")}
  ) {}

${methods.join("\n\n")}
}
`,
      ["ICommandBus", "IQueryBus", "Criteria", "z"],
    ),
    file(`${controller}.spec.ts`, controllerSpec(context)),
  );
  return filesOf;
}

function controllerSpec(context: IContext): string {
  const { entity, fields, has, commands, model } = context;
  const E = entity.pascal;
  const hasMapper = model.operations.some(
    (operation) => operation !== "delete",
  );
  const changed = fields[0]!;
  const args = [
    ...(commands ? ["{ dispatch } as unknown as ICommandBus"] : []),
    ...(has("search") ? ["{ ask } as unknown as IQueryBus"] : []),
    ...(hasMapper ? [`new ${E}RestMapper()`] : []),
  ];
  // A delete takes no field.
  const hasInput = has("create") || has("update") || has("search");
  return `${when(
    hasInput,
    `const input = {
${values(fields, first)}
};
`,
  )}${when(
    has("search"),
    `const found = new ${E}ViewModel({
  id: "1",
  ...input,
${lines(
  fields.filter(({ type }) => type === "date"),
  (field) => `  ${field.name}: new Date(input.${field.name}),`,
)}
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 1,
});
const page = new PaginatedResult([found], 1, 1, 20);
`,
  )}
describe("${E}Controller", () => {
${when(context.finds, '  const id = "01890a5d-ac96-774b-bcce-b302099a8057";\n')}${when(commands, '  const dispatch = vi.fn().mockResolvedValue({ id: "1" });\n')}${when(has("search"), "  const ask = vi.fn().mockResolvedValue(page);\n")}  const controller = new ${E}Controller(
    ${args.join(",\n    ")},
  );

  beforeEach(() => vi.clearAllMocks());
${when(
  has("create"),
  `
  it("dispatches the validated body", async () => {
    await expect(controller.create(input)).resolves.toEqual({ id: "1" });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(${E}CreateCommand);
    expect(command).toMatchObject({
${lines(fields, ({ name }) => `      ${name}: { value: expect.anything() },`)}
    });
  });

  it("answers no field added to the result", async () => {
    dispatch.mockResolvedValueOnce({ id: "1", secret: "s" });

    await expect(controller.create(input)).resolves.toEqual({ id: "1" });
  });
`,
)}${when(
    has("search"),
    `
  it("asks with the criteria of the query string", async () => {
    const criteria = new Criteria();

    await expect(controller.find(criteria)).resolves.toEqual({
      items: [
        {
          id: "1",
          ...input,
          createdAt: "2026-01-02T03:04:05.000Z",
          version: 1,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });

    const [query] = ask.mock.calls[0]!;
    expect(query).toBeInstanceOf(${E}FindByCriteriaQuery);
    expect(query.criteria).toBe(criteria);
  });
`,
  )}${when(
    has("update"),
    `
  it("dispatches the id and the fields to update", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(
      controller.update(id, { ${changed.name}: input.${changed.name} }),
    ).resolves.toEqual({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(${E}UpdateCommand);
    expect(command).toMatchObject({ ${entity.camel}Id: { value: id } });
  });
`,
  )}${when(
    has("delete"),
    `
  it("dispatches the delete and answers nothing", async () => {
    dispatch.mockResolvedValueOnce({ id });

    await expect(controller.delete(id)).resolves.toBeUndefined();

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(${E}DeleteCommand);
    expect(command).toMatchObject({ ${entity.camel}Id: { value: id } });
  });
`,
  )}});
`;
}
