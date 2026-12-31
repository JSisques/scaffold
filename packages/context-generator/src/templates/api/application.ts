import {
  CREATED_AT,
  file,
  first,
  ID,
  lines,
  values,
  vo,
  when,
  type IContext,
  type IFieldContext,
} from "./context.ts";
import { literal, problemCode } from "./samples.ts";
import type { IBody } from "../../output/imports.ts";

/** The fields a caller filters and sorts on: all but the unbounded texts. */
export const filterable = ({ fields }: IContext) =>
  fields.filter(({ type, max }) => type !== "string" || max !== undefined);

export const filterType = ({ type }: IFieldContext) =>
  type === "integer" ? "number" : type;

export const OPERATORS = {
  string: ["eq", "neq", "in", "contains"],
  number: ["eq", "neq", "gt", "gte", "lt", "lte", "in"],
  boolean: ["eq", "neq"],
  date: ["eq", "neq", "gt", "gte", "lt", "lte"],
};

/** The builder of a stored one, for the specs of the handlers. */
const storedBuilder = (context: IContext, value = first) => {
  const { entity, fields } = context;
  return `new ${entity.pascal}Builder()
      .withId(new ${entity.pascal}IdValueObject(id))
${lines(fields, (field) => `      .with${field.pascal}(${vo(field, literal(value(field)))})`)}
      .withCreatedAt(new DateValueObject(new Date(0)))
      .withVersion(1)
      .build()`;
};

function permissions(context: IContext): IBody {
  const { dir, entity, plural, commands, has } = context;
  const keys = [
    ...(has("search") ? [`read: "${plural.kebab}.read",`] : []),
    ...(commands ? [`write: "${plural.kebab}.write",`] : []),
  ];
  return file(
    `${dir}/application/constants/${entity.kebab}-permissions/${entity.kebab}-permissions.constants.ts`,
    `export const ${entity.constant}_PERMISSIONS = {
  ${keys.join("\n  ")}
} as const;
`,
  );
}

function create(context: IContext): IBody[] {
  const { dir, entity, fields } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const path = `${dir}/application/commands/${kebab}-create/${kebab}-create`;
  const required = fields.filter(({ optional }) => !optional);
  const optional = fields.filter(({ optional }) => optional);
  const pick = (list: IFieldContext[]) =>
    `Pick<I${E}Primitives, ${list.map(({ name }) => `"${name}"`).join(" | ")}>`;
  const input = [
    ...(required.length > 0 ? [pick(required)] : []),
    ...(optional.length > 0 ? [`Partial<${pick(optional)}>`] : []),
  ].join(" & ");
  const converter = (field: IFieldContext) =>
    field.optional
      ? `      ${field.name}: (${field.name}) =>
        ${field.name} === undefined || ${field.name} === null ? null : new ${field.vo}(${field.name}),`
      : `      ${field.name}: (${field.name}) => new ${field.vo}(${field.name}),`;
  const invalid = fields.map((field) => ({
    field,
    code: field.sample.invalid[0]!.code,
  }));
  return [
    file(
      `${path}.command.ts`,
      `export class ${E}CreateCommand extends Command<I${E}CreateResult> {
${lines(fields, (field) => `  readonly ${field.name}: ${field.vo}${when(field.optional, " | null")};`)}

  constructor(input: I${E}CreateInput) {
    super();
    const fields = convertFields(input, {
${lines(fields, converter)}
    });
${lines(fields, ({ name }) => `    this.${name} = fields.${name};`)}
  }
}
`,
    ),
    file(
      `${path}.input.ts`,
      `${when(optional.length > 0, "/** An optional field can be left out or `null`. */\n")}export type I${E}CreateInput = ${input};
`,
    ),
    file(
      `${path}.result.ts`,
      `export interface I${E}CreateResult {
  id: string;
}
`,
    ),
    file(
      `${path}.handler.ts`,
      `@CommandHandler(${E}CreateCommand)
export class ${E}CreateHandler implements ICommandHandler<${E}CreateCommand> {
  constructor(
    @Inject(${constant}_WRITE_REPOSITORY_TOKEN)
    private readonly ${context.plural.camel}: I${E}WriteRepository,
    @Inject(${constant}_BUILDER_FACTORY_TOKEN)
    private readonly builders: I${E}BuilderFactory,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
${lines(fields, ({ name }) => `    ${name},`)}
  }: ${E}CreateCommand): Promise<I${E}CreateResult> {
    const ${e} = this.builders
      .create()
${lines(fields, (field) => `      .with${field.pascal}(${field.name})`)}
      .withCreatedAt(new DateValueObject(this.clock.now()))
      .build();
    ${e}.create();
    await this.${context.plural.camel}.save(${e});
    return { id: ${e}.id.value };
  }
}
`,
    ),
    file(
      `${path}.handler.spec.ts`,
      `const input = {
${values(fields, first)}
};

describe("${E}CreateHandler", () => {
  const saved: ${E}Aggregate[] = [];
  const savedEvents: DomainEvent[] = [];
  const now = new Date("${CREATED_AT}");
  const handler = new ${E}CreateHandler(
    {
      save: async (${e}: ${E}Aggregate) => {
        saved.push(${e});
        savedEvents.push(...${e}.peekDomainEvents());
      },
      findById: async () => null,
      delete: async () => undefined,
    },
    new ${E}BuilderFactory(),
    new FixedClock(now),
  );

  beforeEach(() => {
    saved.length = 0;
    savedEvents.length = 0;
  });

  it("saves a new ${entity.words} dated by the clock and returns its id", async () => {
    const result = await handler.execute(new ${E}CreateCommand(input));

    expect(saved).toHaveLength(1);
    expect(result).toEqual({ id: saved[0]!.id.value });
    expect(saved[0]!.toPrimitives()).toEqual({
      ...input,
      id: saved[0]!.id.value,
      createdAt: "${CREATED_AT}",
    });
    expect(savedEvents).toEqual([expect.any(${E}CreatedEvent)]);
  });

  it("turns the input into value objects", () => {
    const command = new ${E}CreateCommand(input);

${lines(fields, (field) => `    expect(command.${field.name}).toEqual(${vo(field, `input.${field.name}`)});`)}
  });
${when(
  optional.length > 0,
  `
  it.each([
    { ${required.map(({ name }) => `${name}: input.${name}`).join(", ")} },
    { ...input, ${optional.map(({ name }) => `${name}: null`).join(", ")} },
  ])("takes an optional field left out or null as null %#", (given) => {
    const command = new ${E}CreateCommand(given);

${lines(optional, ({ name }) => `    expect(command.${name}).toBeNull();`)}
  });
`,
)}
  it("rejects an invalid input with a problem for each wrong field", () => {
    const create = () =>
      new ${E}CreateCommand({
${lines(invalid, ({ field, code }) => `        ${field.name}: ${code},`)}
      });

    expect(create).toThrow(InvalidRequestException);
    expect(create).toThrow(
      expect.objectContaining({
        issues: [
${lines(
  invalid,
  ({ field }) => `          expect.objectContaining({
            pointer: "#/${field.name}",
            code: "${problemCode(field)}",
          }),`,
)}
        ],
      }),
    );
  });
});
`,
    ),
  ];
}

function update(context: IContext): IBody[] {
  const { dir, entity, fields, plural } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const path = `${dir}/application/commands/${kebab}-update/${kebab}-update`;
  const required = fields.filter(({ optional }) => !optional);
  const optional = fields.filter(({ optional }) => optional);
  const picked = fields.map(({ name }) => `"${name}"`).join(" | ");
  const converter = (field: IFieldContext) =>
    field.optional
      ? `      ${field.name}: (${field.name}) =>
        ${field.name} === undefined || ${field.name} === null ? ${field.name} : new ${field.vo}(${field.name}),`
      : `      ${field.name}: (${field.name}) =>
        ${field.name} === undefined ? undefined : new ${field.vo}(${field.name}),`;
  const changed = fields[0]!;
  const spy = `  let ${e}: ${E}Aggregate;
  const findById = vi.fn();
  const save = vi.fn();
  const remove = vi.fn();
  const ${plural.camel} = { findById, save, delete: remove };`;
  return [
    file(
      `${path}.command.ts`,
      `export class ${E}UpdateCommand extends Command<I${E}UpdateResult> {
  readonly ${e}Id: ${E}IdValueObject;
${lines(fields, (field) => `  readonly ${field.name}?: ${field.vo}${when(field.optional, " | null")};`)}

  constructor(input: I${E}UpdateInput) {
    super();
    const fields = convertFields(input, {
      id: (id) => new ${E}IdValueObject(id),
${lines(fields, converter)}
    });
    this.${e}Id = fields.id;
${lines(fields, ({ name }) => `    this.${name} = fields.${name};`)}
  }
}
`,
    ),
    file(
      `${path}.input.ts`,
      `/** A field left out does not change${when(optional.length > 0, ", and `null` clears an optional one")}. */
export type I${E}UpdateInput = Pick<I${E}Primitives, "id"> &
  Partial<Pick<I${E}Primitives, ${picked}>>;
`,
    ),
    file(
      `${path}.result.ts`,
      `export interface I${E}UpdateResult {
  id: string;
}
`,
    ),
    file(
      `${path}.handler.ts`,
      `@CommandHandler(${E}UpdateCommand)
export class ${E}UpdateHandler implements ICommandHandler<${E}UpdateCommand> {
  constructor(
    private readonly assert${E}Exists: Assert${E}ExistsService,
    @Inject(${constant}_WRITE_REPOSITORY_TOKEN)
    private readonly ${plural.camel}: I${E}WriteRepository,
  ) {}

  async execute({
    ${e}Id,
${lines(fields, ({ name }) => `    ${name},`)}
  }: ${E}UpdateCommand): Promise<I${E}UpdateResult> {
    const ${e} = await this.assert${E}Exists.execute(${e}Id);
    ${e}.update({ ${fields.map(({ name }) => name).join(", ")} });
    await this.${plural.camel}.save(${e});
    return { id: ${e}.id.value };
  }
}
`,
    ),
    file(
      `${path}.handler.spec.ts`,
      `const id = "${ID}";

describe("${E}UpdateHandler", () => {
${spy}
  const handler = new ${E}UpdateHandler(
    new Assert${E}ExistsService(${plural.camel}),
    ${plural.camel},
  );

  beforeEach(() => {
    vi.clearAllMocks();
    ${e} = ${storedBuilder(context)};
    findById.mockResolvedValue(${e});
  });

  it("saves the ${entity.words} with only the fields that it receives changed", async () => {
    const before = ${e}.toPrimitives();

    await expect(
      handler.execute(new ${E}UpdateCommand({ id, ${changed.name}: ${literal(changed.sample.b)} })),
    ).resolves.toEqual({ id });

    expect(findById).toHaveBeenCalledWith(new ${E}IdValueObject(id));
    expect(save).toHaveBeenCalledExactlyOnceWith(${e});
    expect(${e}.toPrimitives()).toEqual({
      ...before,
      ${changed.name}: ${literal(changed.sample.b)},
    });
    expect(${e}.peekDomainEvents()).toEqual([expect.any(${E}UpdatedEvent)]);
  });
${when(
  optional.length > 0,
  `
  it("clears an optional field with null", async () => {
    await handler.execute(
      new ${E}UpdateCommand({ id, ${optional.map(({ name }) => `${name}: null`).join(", ")} }),
    );

    expect(${e}.toPrimitives()).toMatchObject({
      ${optional.map(({ name }) => `${name}: null`).join(", ")},
    });
  });
`,
)}
  it("saves nothing if the ${entity.words} does not exist", async () => {
    findById.mockResolvedValue(null);

    await expect(
      handler.execute(new ${E}UpdateCommand({ id })),
    ).rejects.toThrow(${E}NotFoundException);
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects an invalid input with a problem for each wrong field", () => {
    const update = () =>
      new ${E}UpdateCommand({
        id: "1",
${lines(fields, (field) => `        ${field.name}: ${field.sample.invalid[0]!.code},`)}
      });

    expect(update).toThrow(InvalidRequestException);
    expect(update).toThrow(
      expect.objectContaining({
        issues: [${["id", ...fields.map(({ name }) => name)].map((name) => `"#/${name}"`).join(", ")}].map(
          (pointer) => expect.objectContaining({ pointer }),
        ),
      }),
    );
  });
${when(
  required.length > 0,
  `
  it.each([${required.map(({ name }) => `"${name}"`).join(", ")}])("refuses null in %s", (field) => {
    expect(() => new ${E}UpdateCommand({ id, [field]: null })).toThrow(
      InvalidRequestException,
    );
  });
`,
)}});
`,
    ),
  ];
}

function remove(context: IContext): IBody[] {
  const { dir, entity, plural } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const path = `${dir}/application/commands/${kebab}-delete/${kebab}-delete`;
  return [
    file(
      `${path}.command.ts`,
      `export class ${E}DeleteCommand extends Command<I${E}DeleteResult> {
  readonly ${e}Id: ${E}IdValueObject;

  constructor(input: I${E}DeleteInput) {
    super();
    const fields = convertFields(input, {
      id: (id) => new ${E}IdValueObject(id),
    });
    this.${e}Id = fields.id;
  }
}
`,
    ),
    file(
      `${path}.input.ts`,
      `export type I${E}DeleteInput = Pick<I${E}Primitives, "id">;
`,
    ),
    file(
      `${path}.result.ts`,
      `export interface I${E}DeleteResult {
  id: string;
}
`,
    ),
    file(
      `${path}.handler.ts`,
      `@CommandHandler(${E}DeleteCommand)
export class ${E}DeleteHandler implements ICommandHandler<${E}DeleteCommand> {
  constructor(
    private readonly assert${E}Exists: Assert${E}ExistsService,
    @Inject(${constant}_WRITE_REPOSITORY_TOKEN)
    private readonly ${plural.camel}: I${E}WriteRepository,
  ) {}

  async execute({ ${e}Id }: ${E}DeleteCommand): Promise<I${E}DeleteResult> {
    const ${e} = await this.assert${E}Exists.execute(${e}Id);
    ${e}.delete();
    await this.${plural.camel}.delete(${e});
    return { id: ${e}.id.value };
  }
}
`,
    ),
    file(
      `${path}.handler.spec.ts`,
      `const id = "${ID}";

describe("${E}DeleteHandler", () => {
  let ${e}: ${E}Aggregate;
  const findById = vi.fn();
  const save = vi.fn();
  const remove = vi.fn();
  const ${plural.camel} = { findById, save, delete: remove };
  const handler = new ${E}DeleteHandler(
    new Assert${E}ExistsService(${plural.camel}),
    ${plural.camel},
  );

  beforeEach(() => {
    vi.clearAllMocks();
    ${e} = ${storedBuilder(context)};
    findById.mockResolvedValue(${e});
  });

  it("deletes the ${entity.words}", async () => {
    await expect(
      handler.execute(new ${E}DeleteCommand({ id })),
    ).resolves.toEqual({ id });

    expect(findById).toHaveBeenCalledWith(new ${E}IdValueObject(id));
    expect(remove).toHaveBeenCalledExactlyOnceWith(${e});
    expect(${e}.peekDomainEvents()).toEqual([expect.any(${E}DeletedEvent)]);
  });

  it("deletes nothing if the ${entity.words} does not exist", async () => {
    findById.mockResolvedValue(null);

    await expect(
      handler.execute(new ${E}DeleteCommand({ id })),
    ).rejects.toThrow(${E}NotFoundException);
    expect(remove).not.toHaveBeenCalled();
  });

  it("rejects an id that is not a UUID", () => {
    expect(() => new ${E}DeleteCommand({ id: "1" })).toThrow(
      InvalidRequestException,
    );
  });
});
`,
    ),
  ];
}

function assertExists(context: IContext): IBody[] {
  const { dir, entity, one, plural } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const path = `${dir}/application/services/write/assert-${kebab}-exists/assert-${kebab}-exists.service`;
  return [
    file(
      `${path}.ts`,
      `/** Gives the ${entity.words} of an id, and throws if there is none. */
@Injectable()
export class Assert${E}ExistsService {
  constructor(
    @Inject(${constant}_WRITE_REPOSITORY_TOKEN)
    private readonly ${plural.camel}: I${E}WriteRepository,
  ) {}

  async execute(id: ${E}IdValueObject): Promise<${E}Aggregate> {
    const ${e} = await this.${plural.camel}.findById(id);
    if (!${e}) {
      throw new ${E}NotFoundException({ id: id.value });
    }
    return ${e};
  }
}
`,
      [`${E}IdValueObject`, `${E}Aggregate`],
    ),
    file(
      `${path}.spec.ts`,
      `const id = new ${E}IdValueObject("${ID}");
const serviceWith = (found: ${E}Aggregate | null) =>
  new Assert${E}ExistsService({
    findById: async () => found,
  } as unknown as I${E}WriteRepository);

describe("Assert${E}ExistsService", () => {
  it("gives the ${entity.words}", async () => {
    const ${e} = {} as ${E}Aggregate;

    await expect(serviceWith(${e}).execute(id)).resolves.toBe(${e});
  });

  it("rejects an id without ${one}", async () => {
    await expect(serviceWith(null).execute(id)).rejects.toMatchObject({
      code: "${constant}_NOT_FOUND",
      message: \`${entity.words.charAt(0).toUpperCase()}${entity.words.slice(1)} \${id.value} does not exist\`,
    });
  });
});
`,
      [`${E}Aggregate`],
    ),
  ];
}

function search(context: IContext): IBody[] {
  const { dir, entity, fields, plural } = context;
  const { pascal: E, kebab, constant } = entity;
  const path = `${dir}/application/queries/${kebab}-find-by-criteria/${kebab}-find-by-criteria`;
  const allowed = [
    ...filterable(context).map((field) => [field.name, filterType(field)]),
    ["createdAt", "date"],
  ] as [string, keyof typeof OPERATORS][];
  const hidden = fields.find((field) => !filterable(context).includes(field));
  const refused = [
    `{ filters: [{ field: "${hidden?.name ?? "nope"}", operator: "eq", value: "a" }] }`,
    `{ filters: [{ field: "createdAt", operator: "contains", value: "2" }] }`,
    `{ sorts: [{ field: "version", direction: "asc" }] }`,
  ];
  return [
    file(
      `${dir}/application/constants/${kebab}-filter-fields/${kebab}-filter-fields.constants.ts`,
      `/** The fields a caller may filter and sort on. Their type gives their operators. */
export const ${constant}_FILTER_FIELDS = {
${lines(allowed, ([name, type]) => `  ${name}: "${type}",`)}
} as const satisfies Partial<
  Record<keyof ${E}ViewModel, FilterFieldDefinition>
>;
`,
      [`${E}ViewModel`],
    ),
    file(
      `${path}.input.ts`,
      `export interface I${E}FindByCriteriaInput {
  criteria: Criteria;
}
`,
      ["Criteria"],
    ),
    file(
      `${path}.query.ts`,
      `export class ${E}FindByCriteriaQuery extends Query<
  PaginatedResult<${E}ViewModel>
> {
  readonly criteria: Criteria;

  constructor(input: I${E}FindByCriteriaInput) {
    super();
    this.criteria = input.criteria;
  }
}
`,
      ["Criteria", "PaginatedResult", `${E}ViewModel`],
    ),
    file(
      `${path}.handler.ts`,
      `/** Enforces the allowed fields for every transport; each one limits the page size. */
@QueryHandler(${E}FindByCriteriaQuery)
export class ${E}FindByCriteriaHandler implements IQueryHandler<${E}FindByCriteriaQuery> {
  private readonly fields = new FilterFieldRegistry(${constant}_FILTER_FIELDS);

  constructor(
    @Inject(${constant}_READ_REPOSITORY_TOKEN)
    private readonly ${plural.camel}: I${E}ReadRepository,
  ) {}

  async execute({
    criteria,
  }: ${E}FindByCriteriaQuery): Promise<PaginatedResult<${E}ViewModel>> {
    this.fields.assertAllowed(criteria);
    return this.${plural.camel}.findByCriteria(this.paginated(criteria));
  }

  /** The same criteria, always paginated. */
  private paginated(criteria: Criteria): Criteria {
    return criteria.pagination === null
      ? criteria.paginate({ page: 1, pageSize: DEFAULT_PAGE_SIZE })
      : criteria;
  }
}
`,
      ["Criteria", `${E}ViewModel`],
    ),
    file(
      `${path}.handler.spec.ts`,
      `describe("${E}FindByCriteriaHandler", () => {
  const asked: Criteria[] = [];
  const page = new PaginatedResult<${E}ViewModel>([], 0, 1, 20);
  const handler = new ${E}FindByCriteriaHandler({
    findById: async () => null,
    findByCriteria: async (criteria) => {
      asked.push(criteria);
      return page;
    },
  });
  const find = (criteria: Criteria) =>
    handler.execute(new ${E}FindByCriteriaQuery({ criteria }));

  beforeEach(() => {
    asked.length = 0;
  });

  it("paginates by 20 when the criteria has no pagination", async () => {
    await expect(find(new Criteria())).resolves.toBe(page);
    expect(asked[0]!.pagination).toEqual({ page: 1, pageSize: 20 });
  });

  it("keeps the page of the criteria", async () => {
    await find(new Criteria({ pagination: { page: 2, pageSize: 100 } }));

    expect(asked[0]!.pagination).toEqual({ page: 2, pageSize: 100 });
  });

  it.each([
${lines(allowed, ([name, type]) => `    ["${name}", ${JSON.stringify(OPERATORS[type])}],`)}
  ] as const)("accepts %s with %j", async (field, operators) => {
    const filters = operators.map(
      (operator: IFilter["operator"]) =>
        ({
          field,
          operator,
          value: operator === "in" ? ["a"] : "a",
        }) as IFilter,
    );

    await find(new Criteria({ filters }));

    expect(asked[0]!.filters).toEqual(filters);
  });

  it.each([
${lines(refused, (criteria) => `    new Criteria(${criteria}),`)}
  ])("rejects fields and operators that are not allowed", async (criteria) => {
    await expect(find(criteria)).rejects.toThrow(InvalidFilterFieldException);
    expect(asked).toEqual([]);
  });
});
`,
      [`${E}ViewModel`],
    ),
  ];
}

export function applicationTemplates(context: IContext): IBody[] {
  const { has, finds } = context;
  return [
    permissions(context),
    ...(has("create") ? create(context) : []),
    ...(has("update") ? update(context) : []),
    ...(has("delete") ? remove(context) : []),
    ...(finds ? assertExists(context) : []),
    ...(has("search") ? search(context) : []),
  ];
}
