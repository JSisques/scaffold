import {
  file,
  first,
  ID,
  lines,
  none,
  values,
  vo,
  when,
  type IContext,
  type IFieldContext,
} from "./context.ts";
import type { IBody } from "../../output/imports.ts";

/** The column of a field. */
function property(field: IFieldContext): string {
  const column = {
    string:
      field.max === undefined
        ? "p.text()"
        : `p.string().length(${field.vo}.MAX_LENGTH)`,
    integer: "p.integer()",
    // MikroORM reads it as a number, and types it as a text too.
    number: "p.double().$type<number>()",
    boolean: "p.boolean()",
    date: "p.datetime()",
  }[field.type];
  return `${column}${when(field.optional, ".nullable()")}`;
}

/** A stored value of a record, which MikroORM may leave out when empty. */
const stored = ({ name, optional }: IFieldContext) =>
  optional ? `record.${name} ?? null` : `record.${name}`;

export const mikroOrmPaths = ({ dir }: IContext) =>
  `${dir}/infrastructure/persistence/mikro-orm`;

function entityFile(context: IContext): IBody {
  const { entity, one, fields } = context;
  const { pascal: E, kebab } = entity;
  return file(
    `${mikroOrmPaths(context)}/entities/${kebab}/${kebab}.entity.ts`,
    `/** The stored shape of ${one}; ${context.commands ? "the aggregate carries no ORM metadata" : "only this context reads it"}. */
export const ${E}Entity = defineEntity({
  name: "${E}Entity",
  properties: {
    id: p.uuid().primary(),
${lines(fields, (field) => `    ${field.name}: ${property(field)},`)}
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own \`version\`.
    version: p.integer(),
  },
});
`,
  );
}

const model = (context: IContext) => `const model = {
  id: "${ID}",
${values(context.fields, first, "date")}
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 2,
};`;

function mapper(context: IContext): IBody[] {
  const { entity, fields, commands, has } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const path = `${mikroOrmPaths(context)}/mappers/${kebab}/${kebab}.mapper`;
  const toDomainValue = (field: IFieldContext) =>
    field.optional
      ? `record.${field.name} === null || record.${field.name} === undefined ? null : ${vo(field, `record.${field.name}`)}`
      : vo(field, `record.${field.name}`);
  const persisted = (field: IFieldContext) => {
    const source = `${e}.${field.name}${when(field.optional, "?")}.value`;
    return field.optional ? `${source} ?? null` : source;
  };
  const view = `  toViewModel(record: ${E}Record): ${E}ViewModel {
    return new ${E}ViewModel({
      id: record.id,
${lines(fields, (field) => `      ${field.name}: ${stored(field)},`)}
      createdAt: record.createdAt,
      version: record.version,
    });
  }`;
  const domain = `  constructor(
    @Inject(${constant}_BUILDER_FACTORY_TOKEN)
    private readonly builders: I${E}BuilderFactory,
  ) {}

  toDomain(record: ${E}Record): ${E}Aggregate {
    return this.builders
      .create()
      .withId(new ${E}IdValueObject(record.id))
${lines(fields, (field) => `      .with${field.pascal}(${toDomainValue(field)})`)}
      .withCreatedAt(new DateValueObject(record.createdAt))
      .withVersion(record.version)
      .build();
  }

  toPersistence(${e}: ${E}Aggregate): ${E}Record {
    return {
      id: ${e}.id.value,
${lines(fields, (field) => `      ${field.name}: ${persisted(field)},`)}
      createdAt: ${e}.createdAt.value,
      version: ${e}.version,
    };
  }`;
  const body = `type ${E}Record = InferEntity<typeof ${E}Entity>;

@Injectable()
export class ${E}Mapper${when(
    commands,
    ` implements IPersistenceMapper<
  ${E}Aggregate,
  ${E}Record
>`,
  )} {
${[...(commands ? [domain] : []), ...(has("search") ? [view] : [])].join("\n\n")}
}
`;
  const nulls = fields.some(({ optional }) => optional)
    ? `const empty = {
  ...model,
${values(
  fields.filter(({ optional }) => optional),
  none,
)}
};
`
    : "";
  const cases = nulls === "" ? "model" : "model, empty";
  const spec = `${model(context)}
${nulls}
describe("${E}Mapper", () => {
  const mapper = new ${E}Mapper(${when(commands, `new ${E}BuilderFactory()`)});
${when(
  commands,
  `
  it.each([${cases}])("goes to the domain and back without losing anything %#", (stored) => {
    const ${e} = mapper.toDomain(stored);

    expect(${e}.peekDomainEvents()).toEqual([]);
    expect(mapper.toPersistence(${e})).toEqual(stored);
  });
`,
)}${when(
    has("search"),
    `
  it.each([${cases}])("builds the view model %#", (stored) => {
    expect(mapper.toViewModel(stored)).toEqual(stored);
  });
`,
  )}});
`;
  return [
    file(`${path}.ts`, body, [`${E}Aggregate`, `${E}Entity`]),
    file(`${path}.spec.ts`, spec),
  ];
}

/** A row as the ORM gives it, and an entity manager that finds it. */
const fakeEm = (context: IContext) => `const id = "${ID}";
const row = {
  id,
${values(context.fields, first, "date")}
  createdAt: new Date(0),
  version: 1,
};`;

const em = `  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;`;

const mapperInstance = ({ commands, entity }: IContext) =>
  `new ${entity.pascal}Mapper(${commands ? `new ${entity.pascal}BuilderFactory()` : ""})`;

function writeRepository(context: IContext): IBody[] {
  const { entity } = context;
  const { pascal: E, kebab } = entity;
  const path = `${mikroOrmPaths(context)}/repositories/${kebab}-write-mikro-orm/${kebab}-write-mikro-orm.repository`;
  return [
    file(
      `${path}.ts`,
      `@Injectable()
export class ${E}WriteMikroOrmRepository
  extends MikroOrmWriteRepository<
    ${E}IdValueObject,
    ${E}Aggregate,
    InferEntity<typeof ${E}Entity>
  >
  implements I${E}WriteRepository
{
  constructor(
    em: EntityManager,
    mapper: ${E}Mapper,
    @Inject(UNIT_OF_WORK) unitOfWork: MikroOrmUnitOfWork,
    @Inject(EVENT_BUS) eventBus: IEventBus,
  ) {
    super({ em, unitOfWork, eventBus, entity: ${E}Entity, mapper });
  }
}
`,
      [`${E}IdValueObject`, `${E}Aggregate`],
    ),
    file(
      `${path}.spec.ts`,
      `${fakeEm(context)}

// Saving and its version races are proven by test/${context.context.kebab}-persistence.
describe("${E}WriteMikroOrmRepository", () => {
${em}
  const repository = new ${E}WriteMikroOrmRepository(
    em,
    ${mapperInstance(context)},
    {} as MikroOrmUnitOfWork,
    {} as IEventBus,
  );

  it("finds a stored ${entity.words} at its version, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(repository.findById(new ${E}IdValueObject(id))).resolves.toBe(
      null,
    );
    const found = await repository.findById(new ${E}IdValueObject(id));

    expect(found).toBeInstanceOf(${E}Aggregate);
    expect(found).toMatchObject({ version: 1 });
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([${E}Entity, { id }]);
  });
});
`,
      ["MikroOrmUnitOfWork", "IEventBus"],
    ),
  ];
}

function readRepository(context: IContext): IBody[] {
  const { entity } = context;
  const { pascal: E, kebab } = entity;
  const path = `${mikroOrmPaths(context)}/repositories/${kebab}-read-mikro-orm/${kebab}-read-mikro-orm.repository`;
  return [
    file(
      `${path}.ts`,
      `@Injectable()
export class ${E}ReadMikroOrmRepository
  extends MikroOrmReadRepository<
    ${E}IdValueObject,
    InferEntity<typeof ${E}Entity>,
    ${E}ViewModel
  >
  implements I${E}ReadRepository
{
  constructor(em: EntityManager, mapper: ${E}Mapper) {
    super({
      em,
      entity: ${E}Entity,
      toView: (record) => mapper.toViewModel(record),
    });
  }
}
`,
      [`${E}IdValueObject`, `${E}ViewModel`],
    ),
    file(
      `${path}.spec.ts`,
      `${fakeEm(context)}

describe("${E}ReadMikroOrmRepository", () => {
${em}
  const repository = new ${E}ReadMikroOrmRepository(
    em,
    ${mapperInstance(context)},
  );

  it("finds the view model of a stored ${entity.words}, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(
      repository.findById(new ${E}IdValueObject(id)),
    ).resolves.toBeNull();
    const found = await repository.findById(new ${E}IdValueObject(id));

    expect(found).toBeInstanceOf(${E}ViewModel);
    expect(found).toEqual(row);
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([${E}Entity, { id }]);
  });
});
`,
    ),
  ];
}

export function infrastructureTemplates(context: IContext): IBody[] {
  return [
    entityFile(context),
    ...mapper(context),
    ...(context.commands ? writeRepository(context) : []),
    ...(context.has("search") ? readRepository(context) : []),
  ];
}
