import {
  CREATED_AT,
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
import { literal } from "./samples.ts";
import { INT32_MAX, INT32_MIN } from "../../input/validate.ts";
import type { IBody } from "../../output/imports.ts";

const EXCEPTIONS = {
  string: "InvalidStringException",
  integer: "InvalidNumberException",
  number: "InvalidNumberException",
  boolean: "InvalidBooleanException",
  date: "InvalidDateException",
};

function valueObjectBody(field: IFieldContext, owner: string): string {
  const { vo: name, min, max } = field;
  const brand = `  declare protected readonly brand: typeof ${name};`;
  const limit = (key: string, value: number | string) =>
    `  static readonly ${key} = ${value};\n`;
  switch (field.type) {
    case "string": {
      // "Not empty" needs no name.
      const named = min !== undefined && min > 1;
      const minLength = named ? `${name}.MIN_LENGTH` : min ? "1" : undefined;
      return `export class ${name} extends StringValueObject {
${when(named, limit("MIN_LENGTH", min!))}${when(max !== undefined, limit("MAX_LENGTH", max!))}
${brand}

  constructor(value: string) {
    super(value, {
      ${when(minLength, `minLength: ${minLength},`)}
      ${when(max !== undefined, `maxLength: ${name}.MAX_LENGTH,`)}
      // PostgreSQL does not store NUL characters.
      pattern: /^[^\\0]*$/,
    });
  }
}
`;
    }
    case "integer":
    case "number": {
      const integer = field.type === "integer";
      const low = min ?? (integer ? INT32_MIN : undefined);
      const high = max ?? (integer ? INT32_MAX : undefined);
      const options = [
        ...(integer ? ["integer: true"] : []),
        ...(low === undefined ? [] : [`min: ${name}.MIN`]),
        ...(high === undefined ? [] : [`max: ${name}.MAX`]),
      ];
      return `export class ${name} extends NumberValueObject {
${when(
  integer && (min === undefined || max === undefined),
  "  // Without a limit of its own, the one of `integer` in PostgreSQL.\n",
)}${when(low !== undefined, limit("MIN", low!))}${when(high !== undefined, limit("MAX", high!))}
${brand}

  constructor(value: number) {
    super(value${when(options.length > 0, `, { ${options.join(", ")} }`)});
  }
}
`;
    }
    case "boolean":
      return `export class ${name} extends BooleanValueObject {
${brand}

  constructor(value: boolean) {
    super(value);
  }
}
`;
    case "date":
      return `/** A point in time of ${owner}, between the years that PostgreSQL reads. */
export class ${name} extends DateValueObject {
  static readonly MIN = new Date("0001-01-01T00:00:00Z");
  static readonly MAX = new Date("9999-12-31T23:59:59.999Z");
  /** A date and time with its offset, as ISO 8601 writes it. */
  static readonly ISO_8601 =
    /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2}(\\.\\d+)?)?(Z|[+-]\\d{2}:\\d{2})$/;

${brand}

  constructor(value: Date | string) {
    super(value instanceof Date ? value : ${name}.read(value), {
      min: ${name}.MIN,
      max: ${name}.MAX,
    });
  }

  /** Invalid for a text that is not one, or a day that its month does not have. */
  private static read(text: string): Date {
    const real =
      ${name}.ISO_8601.test(text) &&
      new Date(text.slice(0, 10)).getUTCDate() === Number(text.slice(8, 10));
    return new Date(real ? text : Number.NaN);
  }
}
`;
  }
}

function valueObjectSpec(field: IFieldContext): string {
  const { vo: name, type, min, max, sample } = field;
  const limits = [min, max].filter((limit) => limit !== undefined);
  const accepted = [
    literal(sample.a),
    literal(sample.b),
    ...limits.map((limit) =>
      literal(type === "string" ? "a".repeat(limit) : limit),
    ),
  ];
  const read =
    type === "date"
      ? "new " + name + "(value).value.toISOString()"
      : "new " + name + "(value).value";
  return `describe("${name}", () => {
  it.each([${[...new Set(accepted)].join(", ")}])("accepts %j", (value) => {
    expect(${read}).toBe(value);
  });

  it.each([${sample.invalid.map(({ code }) => code).join(", ")}])(
    "rejects %j",
    (value) => {
      expect(() => new ${name}(value)).toThrow(${EXCEPTIONS[type]});
    },
  );
});
`;
}

const propType = (field: IFieldContext) =>
  field.optional ? `${field.vo} | null` : field.vo;

const primitiveOf = (field: IFieldContext, source: string) => {
  const read = field.type === "date" ? "toPrimitives()" : "value";
  return field.optional
    ? `${source}.${field.name}?.${read} ?? null`
    : `${source}.${field.name}.${read}`;
};

/** `.withId(…).withTitle(…)` for the builder of a stored one. */
export const withFields = (
  context: IContext,
  value: (field: IFieldContext) => string,
) => lines(context.fields, (field) => `.with${field.pascal}(${value(field)})`);

function valueObjects(context: IContext): IBody[] {
  const { dir, entity, one, fields, commands } = context;
  const id = `${entity.pascal}IdValueObject`;
  const idPath = `${dir}/domain/value-objects/${entity.kebab}-id/${entity.kebab}-id.vo`;
  // Without a write side, the ORM entity only reads the longest text.
  const needed = fields.filter(
    ({ type, max }) => commands || (type === "string" && max !== undefined),
  );
  return [
    file(
      `${idPath}.ts`,
      `export class ${id} extends UuidValueObject {
  declare protected readonly brand: typeof ${id};

  constructor(value: string) {
    super(value);
  }

  static generate(): ${id} {
    return new ${id}(generateUuidV7());
  }
}
`,
    ),
    file(
      `${idPath}.spec.ts`,
      `describe("${id}", () => {
  it("accepts a UUID and rejects anything else", () => {
    const value = "${ID}";

    expect(new ${id}(value).value).toBe(value);
    expect(() => new ${id}("1")).toThrow(InvalidUuidException);
  });

  it("generates a different id each time", () => {
    const id = ${id}.generate();

    expect(id).toBeInstanceOf(${id});
    expect(id.equals(${id}.generate())).toBe(false);
  });
});
`,
    ),
    ...needed.flatMap((field) => {
      const path = `${dir}/domain/value-objects/${entity.kebab}-${field.kebab}/${entity.kebab}-${field.kebab}.vo`;
      return [
        file(`${path}.ts`, valueObjectBody(field, one)),
        file(`${path}.spec.ts`, valueObjectSpec(field)),
      ];
    }),
  ];
}

function viewModel(context: IContext): IBody[] {
  const { dir, entity, fields } = context;
  const name = `${entity.pascal}ViewModel`;
  const path = `${dir}/domain/view-models/${entity.kebab}/${entity.kebab}.view-model`;
  const type = (field: IFieldContext) =>
    `${field.type === "date" ? "Date" : field.ts}${when(field.optional, " | null")}`;
  return [
    file(
      `${path}.ts`,
      `export interface I${name}Props {
  id: string;
${lines(fields, (field) => `  ${field.name}: ${type(field)};`)}
  createdAt: Date;
  version: number;
}

export class ${name} {
  readonly id: string;
${lines(fields, (field) => `  readonly ${field.name}: ${type(field)};`)}
  readonly createdAt: Date;
  readonly version: number;

  constructor(props: I${name}Props) {
    this.id = props.id;
${lines(fields, ({ name }) => `    this.${name} = props.${name};`)}
    this.createdAt = props.createdAt;
    this.version = props.version;
  }
}
`,
    ),
    file(
      `${path}.spec.ts`,
      `describe("${name}", () => {
  it("serializes its fields", () => {
    const props = {
      id: "id",
${values(fields, first, "date")}
      createdAt: new Date("${CREATED_AT}"),
      version: 1,
    };

    expect(JSON.parse(JSON.stringify(new ${name}(props)))).toEqual({
      ...props,
${lines(
  fields.filter(({ type }) => type === "date"),
  (field) => `      ${field.name}: ${literal(field.sample.a)},`,
)}
      createdAt: "${CREATED_AT}",
    });
  });
});
`,
    ),
  ];
}

const DONE = { create: "Created", update: "Updated", delete: "Deleted" };

function events(context: IContext): IBody[] {
  const { dir, entity } = context;
  return (["create", "update", "delete"] as const)
    .filter(context.has)
    .map((operation) => {
      const done = DONE[operation].toLowerCase();
      return file(
        `${dir}/domain/events/${entity.kebab}-${done}/${entity.kebab}-${done}.event.ts`,
        `export class ${entity.pascal}${DONE[operation]}Event extends DomainEvent<I${entity.pascal}Primitives> {
  static readonly EVENT_NAME = "${entity.constant}_${done.toUpperCase()}";
}
`,
      );
    });
}

function aggregate(context: IContext): IBody[] {
  const { dir, entity, fields, has } = context;
  const { pascal: E, camel: e, kebab } = entity;
  const name = `${E}Aggregate`;
  const path = `${dir}/domain/aggregates/${kebab}/${kebab}.aggregate`;
  const update = has("update");
  const picked = fields.map(({ name }) => `"${name}"`).join(" | ");
  const change = (field: IFieldContext) =>
    field.optional
      ? `    this._${field.name} =
      changes.${field.name} === undefined ? this._${field.name} : changes.${field.name};`
      : `    this._${field.name} = changes.${field.name} ?? this._${field.name};`;
  const body = `export interface I${E}Props {
  id: ${E}IdValueObject;
${lines(fields, (field) => `  ${field.name}: ${propType(field)};`)}
  createdAt: DateValueObject;
  version?: number;
}

export class ${name} extends AggregateRoot<${E}IdValueObject> {
${lines(fields, (field) =>
  update
    ? `  private _${field.name}: ${propType(field)};`
    : `  readonly ${field.name}: ${propType(field)};`,
)}
  readonly createdAt: DateValueObject;

  /** Only \`${E}Builder\` calls it. */
  constructor(props: I${E}Props) {
    super(props.id, props.version);
${lines(fields, ({ name }) => `    this.${update ? "_" : ""}${name} = props.${name};`)}
    this.createdAt = props.createdAt;
  }
${when(
  update,
  fields
    .map(
      (field) => `
  get ${field.name}(): ${propType(field)} {
    return this._${field.name};
  }
`,
    )
    .join(""),
)}${when(
    has("create"),
    `
  /** Records the creation of a new ${entity.words}; a stored one is only built. */
  create(): void {
    this.record(${E}CreatedEvent, this.toPrimitives());
  }
`,
  )}${when(
    update,
    `
  /** A field left out keeps its value${when(
    fields.some(({ optional }) => optional),
    ", and `null` clears an optional one",
  )}. */
  update(changes: Partial<Pick<I${E}Props, ${picked}>>): void {
${lines(fields, change)}
    this.record(${E}UpdatedEvent, this.toPrimitives());
  }
`,
  )}${when(
    has("delete"),
    `
  /** Records the deletion; the repository removes the row. */
  delete(): void {
    this.record(${E}DeletedEvent, this.toPrimitives());
  }
`,
  )}
  toPrimitives(): I${E}Primitives {
    return {
      id: this.id.value,
${lines(fields, (field) => `      ${field.name}: ${primitiveOf(field, "this")},`)}
      createdAt: this.createdAt.toPrimitives(),
    };
  }
}
`;
  const event = (done: string) => `
    const [recorded, ...others] = ${e}.peekDomainEvents();
    expect(others).toEqual([]);
    expect(recorded).toBeInstanceOf(${E}${done}Event);`;
  const changes: [string, string][] = fields.flatMap((field) => [
    [
      `{ ${field.name}: ${vo(field, literal(field.sample.b))} }`,
      `{ ...primitives, ${field.name}: ${literal(field.sample.b)} }`,
    ],
    ...(field.optional
      ? [
          [
            `{ ${field.name}: null }`,
            `{ ...primitives, ${field.name}: null }`,
          ] as [string, string],
        ]
      : []),
  ]);
  const spec = `const primitives = {
  id: "${ID}",
${values(fields, first)}
  createdAt: "${CREATED_AT}",
};

const build${E} = (version = 0) =>
  new ${E}Builder()
    .withId(new ${E}IdValueObject(primitives.id))
${withFields(context, (field) => vo(field, `primitives.${field.name}`))}
    .withCreatedAt(new DateValueObject(new Date(primitives.createdAt)))
    .withVersion(version)
    .build();
const now = new Date("2026-02-03T04:05:06.000Z");

describe("${name}", () => {
  beforeAll(() => void vi.useFakeTimers({ now }));
  afterAll(() => void vi.useRealTimers());
${when(
  has("create"),
  `
  it("records ${E}CreatedEvent with all its data when it is created", () => {
    const ${e} = build${E}();
    ${e}.create();

    expect(${e}.version).toBe(0);${event("Created")}
    expect(recorded).toMatchObject({
      data: primitives,
      aggregateId: primitives.id,
      aggregateType: "${name}",
      aggregateVersion: 1,
      occurredAt: now,
    });
  });
`,
)}${when(
    update,
    `
  it.each([
${lines(changes, ([input, data]) => `    [${input}, ${data}],`)}
  ])("changes only the fields of the update %#", (changes, data) => {
    const ${e} = build${E}(3);
    ${e}.update(changes);

    expect(${e}.toPrimitives()).toEqual(data);${event("Updated")}
    expect(recorded).toMatchObject({
      data,
      aggregateId: primitives.id,
      aggregateType: "${name}",
      aggregateVersion: 4,
      occurredAt: now,
    });
  });
`,
  )}${when(
    has("delete"),
    `
  it("records ${E}DeletedEvent with its last data when it is deleted", () => {
    const ${e} = build${E}(3);
    ${e}.delete();
${event("Deleted")}
    expect(recorded).toMatchObject({
      data: primitives,
      aggregateId: primitives.id,
      aggregateType: "${name}",
      aggregateVersion: 4,
      occurredAt: now,
    });
  });
`,
  )}
  it("gives its data as primitives", () => {
    expect(build${E}().toPrimitives()).toEqual(primitives);
  });
${when(
  fields.some(({ optional }) => optional),
  `
  it("gives null for an optional field without a value", () => {
    const ${e} = new ${E}Builder()
${withFields(context, (field) => (field.optional ? "null" : vo(field, literal(field.sample.a))))}
      .withCreatedAt(new DateValueObject(new Date(primitives.createdAt)))
      .build();

    expect(${e}.toPrimitives()).toMatchObject({
${values(
  fields.filter(({ optional }) => optional),
  none,
)}
    });
  });
`,
)}});
`;
  const types = [
    `${E}IdValueObject`,
    "DateValueObject",
    ...fields.map((f) => f.vo),
  ];
  return [file(`${path}.ts`, body, types), file(`${path}.spec.ts`, spec)];
}

function builder(context: IContext): IBody[] {
  const { dir, entity, one, many, fields } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const folder = `${dir}/domain/builders/${kebab}`;
  const required = [
    ...fields.filter(({ optional }) => !optional).map(({ name }) => name),
    "createdAt",
  ];
  const all = [...fields.map(({ name }) => name), "createdAt"];
  const sampleVo = (field: IFieldContext) => vo(field, literal(field.sample.a));
  const without = (missing: string) =>
    `new ${E}Builder()${all
      .filter((name) => name !== missing && required.includes(name))
      .map(
        (name) =>
          `.with${name.charAt(0).toUpperCase()}${name.slice(1)}(${name})`,
      )
      .join("")}`;
  return [
    file(
      `${folder}/${kebab}-builder.factory.ts`,
      `export const ${constant}_BUILDER_FACTORY_TOKEN = Symbol("${constant}_BUILDER_FACTORY_TOKEN");

export type I${E}BuilderFactory = IBuilderFactory<${E}Builder>;

export class ${E}BuilderFactory implements I${E}BuilderFactory {
  create(): ${E}Builder {
    return new ${E}Builder();
  }
}
`,
    ),
    file(
      `${folder}/${kebab}.builder.ts`,
      `/** Builds new and stored ${many}. Without an id, the ${entity.words} gets a fresh one. */
export class ${E}Builder extends Builder<${E}Aggregate> {
  private id?: ${E}IdValueObject;
${lines(fields, (field) =>
  field.optional
    ? `  private ${field.name}: ${field.vo} | null = null;`
    : `  private ${field.name}?: ${field.vo};`,
)}
  private createdAt?: DateValueObject;
  private version?: number;

  withId(id: ${E}IdValueObject): this {
    this.id = id;
    return this;
  }
${fields
  .map(
    (field) => `
  with${field.pascal}(${field.name}: ${propType(field)}): this {
    this.${field.name} = ${field.name};
    return this;
  }
`,
  )
  .join("")}
  withCreatedAt(createdAt: DateValueObject): this {
    this.createdAt = createdAt;
    return this;
  }

  withVersion(version: number): this {
    this.version = version;
    return this;
  }

  build(): ${E}Aggregate {
    this.validate();
    return new ${E}Aggregate({
      id: this.id ?? ${E}IdValueObject.generate(),
${lines(fields, ({ name, optional }) => `      ${name}: this.${name}${optional ? "" : "!"},`)}
      createdAt: this.createdAt!,
      version: this.version,
    });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return {
${lines(required, (name) => `      ${name}: this.${name},`)}
    };
  }
}
`,
      ["DateValueObject", ...fields.map((field) => field.vo)],
    ),
    file(
      `${folder}/${kebab}.builder.spec.ts`,
      `const id = new ${E}IdValueObject("${ID}");
${lines(fields, (field) => `const ${field.name} = ${sampleVo(field)};`)}
const createdAt = new DateValueObject(new Date("${CREATED_AT}"));

describe("${E}Builder", () => {
  it("builds a stored ${entity.words} with its id and version, and no event", () => {
    const ${e} = new ${E}Builder()
      .withId(id)
${withFields(context, (field) => field.name)}
      .withCreatedAt(createdAt)
      .withVersion(3)
      .build();

    expect(${e}).toMatchObject({ id, ${all.join(", ")}, version: 3 });
    expect(${e}.peekDomainEvents()).toEqual([]);
  });

  it("gives a new ${entity.words} its own id and version 0", () => {
    const buildNew = () =>
      new ${E}Builder()
${withFields(context, (field) => field.name)}
        .withCreatedAt(createdAt)
        .build();
    const ${e} = buildNew();

    expect(${e}.version).toBe(0);
    expect(${e}.id).toBeInstanceOf(${E}IdValueObject);
    expect(${e}.id.equals(buildNew().id)).toBe(false);
  });

  it.each([
${lines(required, (name) => `    ["${name}", ${without(name)}],`)}
  ])("does not build ${one} without its %s", (field, builder) => {
    expect(() => builder.build()).toThrow(FieldIsRequiredException);
    expect(() => builder.build()).toThrow(field);
  });
});
`,
    ),
  ];
}

export function domainTemplates(context: IContext): IBody[] {
  const { dir, entity, fields, has, commands, finds } = context;
  const { pascal: E, kebab, constant } = entity;
  const title = entity.words.charAt(0).toUpperCase() + entity.words.slice(1);
  return [
    ...valueObjects(context),
    ...(has("search") ? viewModel(context) : []),
    ...(commands
      ? [
          file(
            `${dir}/domain/primitives/${kebab}/${kebab}.primitives.ts`,
            `export interface I${E}Primitives {
  id: string;
${lines(fields, (field) => `  ${field.name}: ${field.ts}${when(field.optional, " | null")};`)}
  createdAt: string;
}
`,
          ),
          ...events(context),
          ...aggregate(context),
          ...builder(context),
          file(
            `${dir}/domain/repositories/${kebab}-write/${kebab}-write.repository.ts`,
            `export const ${constant}_WRITE_REPOSITORY_TOKEN = Symbol(
  "${constant}_WRITE_REPOSITORY_TOKEN",
);

export type I${E}WriteRepository = IWriteRepository<
  ${E}IdValueObject,
  ${E}Aggregate
>;
`,
            [`${E}IdValueObject`, `${E}Aggregate`],
          ),
        ]
      : []),
    ...(finds
      ? [
          file(
            `${dir}/domain/exceptions/${kebab}-not-found/${kebab}-not-found.exception.ts`,
            `export interface I${E}NotFoundProps {
  id: string;
}

export class ${E}NotFoundException extends DomainException {
  constructor(props: I${E}NotFoundProps) {
    super("${constant}_NOT_FOUND", \`${title} \${props.id} does not exist\`);
  }
}
`,
          ),
        ]
      : []),
    ...(has("search")
      ? [
          file(
            `${dir}/domain/repositories/${kebab}-read/${kebab}-read.repository.ts`,
            `export const ${constant}_READ_REPOSITORY_TOKEN = Symbol("${constant}_READ_REPOSITORY_TOKEN");

export type I${E}ReadRepository = IReadRepository<
  ${E}IdValueObject,
  ${E}ViewModel
>;
`,
            [`${E}IdValueObject`, `${E}ViewModel`],
          ),
        ]
      : []),
  ];
}
