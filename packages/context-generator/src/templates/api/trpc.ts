import { file, first, lines, values, when, type IContext } from "./context.ts";
import { criteriaSchema, idDtos } from "./mcp.ts";
import {
  createShape,
  mapperClass,
  mapperSpec,
  updateNotes,
  updateShape,
} from "./rest.ts";
import type { IBody } from "../../output/imports.ts";

export function trpcTemplates(context: IContext): IBody[] {
  const { dir, entity, plural, fields, has, commands } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const root = `${dir}/transport/trpc`;
  const operations = context.model.operations;
  const schema = (action: string, body: string) =>
    file(
      `${root}/schemas/${kebab}-${action}/${kebab}-${action}.schema.ts`,
      body,
    );
  const schemas = [
    ...(has("create")
      ? [
          schema(
            "create",
            `/** The shape of the input; the domain owns the rules of each value. */
export const ${e}CreateSchema = z.object({
${createShape(fields)}
});
`,
          ),
        ]
      : []),
    ...(has("update")
      ? [
          schema(
            "update",
            `/** ${updateNotes(fields)}; the domain owns the rules of each value. */
export const ${e}UpdateSchema = z.object({
  id: z.string(),
${updateShape(fields)}
});
`,
          ),
        ]
      : []),
    ...(has("delete")
      ? [
          schema(
            "delete",
            `export const ${e}DeleteSchema = z.object({
  id: z.string(),
});
`,
          ),
        ]
      : []),
    ...(has("search")
      ? [
          schema(
            "find-by-criteria",
            `export const ${e}FindByCriteriaSchema = ${criteriaSchema(context, false)};
`,
          ),
        ]
      : []),
  ];

  const procedures = [
    ...(["create", "update", "delete"] as const).filter(has).map((action) => {
      const Action = action.charAt(0).toUpperCase() + action.slice(1);
      return `    ${action}: trpc.procedure
      .use(requirePermissions(${constant}_PERMISSIONS.write))
      .input(${e}${Action}Schema)
      .mutation(async ({ input }) =>
        this.mapper.to${Action}dResponse(
          await this.commandBus.dispatch(new ${E}${Action}Command(input)),
        ),
      ),`;
    }),
    ...(has("search")
      ? [
          `    findByCriteria: trpc.procedure
      .use(requirePermissions(${constant}_PERMISSIONS.read))
      .input(${e}FindByCriteriaSchema)
      .query(async ({ input }) =>
        this.mapper.toPageResponse(
          await this.queryBus.ask(
            new ${E}FindByCriteriaQuery({
              criteria: toCriteria(input, this.options),
            }),
          ),
        ),
      ),`,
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
    `    private readonly mapper: ${E}TrpcMapper,`,
  ];
  const router = `${root}/routers/${kebab}/${kebab}.router`;
  const body = `/** The procedures of \`${plural.kebab}\`. */
@Injectable()
export class ${E}Router {
${when(
  has("search"),
  `  private readonly options = {
    fields: new FilterFieldRegistry(${constant}_FILTER_FIELDS),
    defaultPageSize: DEFAULT_PAGE_SIZE,
    maxPageSize: MAX_PAGE_SIZE,
  };
`,
)}
  readonly router = trpc.router({
    // Before \`.input()\`, so only who may call it learns what is wrong with it.
${procedures.join("\n")}
  });

  constructor(
${parameters.join("\n")}
  ) {}
}
`;
  const changed = fields[0]!;
  // A delete takes no field.
  const hasInput = has("create") || has("update") || has("search");
  const spec = `${when(
    hasInput,
    `const input = {
${values(fields, first)}
};
`,
  )}${when(
    has("search"),
    `const response = {
  id: "1",
  ...input,
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};
const found = new ${E}ViewModel({
  ...response,
${lines(
  fields.filter(({ type }) => type === "date"),
  (field) => `  ${field.name}: new Date(input.${field.name}),`,
)}
  createdAt: new Date(response.createdAt),
});
`,
  )}const context = {
  kit: {
    errors: new ErrorStatusRegistry(),
    authorize: async () => undefined,
    openSubscription: () => undefined,
  },
};

describe("${E}Router", () => {
${when(has("update") || has("delete"), '  const id = "01890a5d-ac96-774b-bcce-b302099a8057";\n')}${when(commands, '  const dispatch = vi.fn().mockResolvedValue({ id: "1" });\n')}${when(
    has("search"),
    "  const ask = vi.fn().mockResolvedValue(new PaginatedResult([found], 1, 1, 20));\n",
  )}  const ${e}Router = new ${E}Router(
${lines(
  [
    ...(commands ? ["{ dispatch } as unknown as ICommandBus"] : []),
    ...(has("search") ? ["{ ask } as unknown as IQueryBus"] : []),
    `new ${E}TrpcMapper()`,
  ],
  (argument) => `    ${argument},`,
)}
  );
  const caller = ${e}Router.router.createCaller(context);

  beforeEach(() => vi.clearAllMocks());
${when(
  has("create"),
  `
  it("dispatches the command and answers its result", async () => {
    dispatch.mockResolvedValueOnce({ id: "1", secret: "s" });

    await expect(caller.create(input)).resolves.toEqual({ id: "1" });

    expect(dispatch.mock.calls[0]![0]).toBeInstanceOf(${E}CreateCommand);
  });

  it("dispatches nothing on invalid input", async () => {
    await expect(caller.create(1 as never)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(dispatch).not.toHaveBeenCalled();
  });
`,
)}${when(
    has("update"),
    `
  it("dispatches the update and answers its result", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(
      caller.update({ id, ${changed.name}: input.${changed.name} }),
    ).resolves.toEqual({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(${E}UpdateCommand);
    expect(command).toMatchObject({ ${e}Id: { value: id } });
  });
`,
  )}${when(
    has("delete"),
    `
  it("dispatches the delete and answers its result", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(caller.delete({ id })).resolves.toEqual({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(${E}DeleteCommand);
    expect(command).toMatchObject({ ${e}Id: { value: id } });
  });
`,
  )}${when(
    has("search"),
    `
  it("asks with the criteria of its input", async () => {
    await expect(
      caller.findByCriteria({
        filters: [{ field: "createdAt", operator: "lt", value: "2026-01-02" }],
        pagination: { pageSize: 5 },
      }),
    ).resolves.toEqual({
      items: [response],
      total: 1,
      page: 1,
      pageSize: 20,
    });

    const [query] = ask.mock.calls[0]!;
    expect(query).toBeInstanceOf(${E}FindByCriteriaQuery);
    expect(query.criteria).toMatchObject({
      filters: [
        { field: "createdAt", operator: "lt", value: new Date("2026-01-02") },
      ],
      pagination: { page: 1, pageSize: 5 },
    });
  });

  it("asks nothing over the page limit", async () => {
    await expect(
      caller.findByCriteria({ pagination: { pageSize: 101 } }),
    ).rejects.toMatchObject({
      cause: { issues: [{ parameter: "pagination.pageSize" }] },
    });
    expect(ask).not.toHaveBeenCalled();
  });
`,
  )}});
`;
  const mapper = `${root}/mappers/${kebab}-trpc/${kebab}-trpc.mapper`;
  return [
    ...idDtos(context, root, "trpc"),
    ...schemas,
    file(`${mapper}.ts`, mapperClass(context, "Trpc", operations), [
      `${E}ViewModel`,
      "PaginatedResult",
    ]),
    file(
      `${mapper}.spec.ts`,
      mapperSpec(context, `${E}TrpcMapper`, operations),
    ),
    file(`${router}.ts`, body, ["ICommandBus", "IQueryBus"]),
    file(`${router}.spec.ts`, spec, ["ICommandBus", "IQueryBus"]),
  ];
}
