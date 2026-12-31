import {
  file,
  first,
  values,
  when,
  type IContext,
  type IFieldContext,
} from "./context.ts";
import type { IBody } from "../../output/imports.ts";

const SCALARS = {
  string: "String",
  integer: "Int",
  number: "Float",
  boolean: "Boolean",
  date: "Date",
};

export function graphqlTemplates(context: IContext): IBody[] {
  const { dir, entity, plural, fields, has, commands } = context;
  const { pascal: E, camel: e, kebab, constant } = entity;
  const root = `${dir}/transport/graphql`;
  const files: IBody[] = [];
  const response = (name: string, body: string) =>
    files.push(
      file(
        `${root}/dtos/${name}-graphql-response/${name}-graphql.response.dto.ts`,
        body,
      ),
    );
  const request = (name: string, body: string) =>
    files.push(
      file(
        `${root}/dtos/${name}-graphql-request/${name}-graphql.request.dto.ts`,
        body,
      ),
    );
  const idResponse = (done: string) =>
    response(
      `${kebab}-${done.toLowerCase()}`,
      `@ObjectType("${done}${E}")
export class ${E}${done}GraphqlResponseDto {
  @Field(() => String)
  id!: string;
}
`,
    );
  const member = (
    name: string,
    scalar: string,
    type: string,
    nullable: boolean,
    optional = false,
  ) => `  @Field(() => ${scalar}${when(nullable, ", { nullable: true }")})
  ${name}${optional ? "?" : "!"}: ${type};
`;
  // A date arrives as text, which the value object reads.
  const input = (field: IFieldContext, update: boolean) =>
    member(
      field.name,
      field.type === "date" ? "String" : SCALARS[field.type],
      `${field.ts}${when(field.optional, " | null")}`,
      field.optional || update,
      field.optional || update,
    );

  if (has("create")) {
    idResponse("Created");
    request(
      `${kebab}-create`,
      `@InputType("${E}CreateInput")
export class ${E}CreateGraphqlRequestDto {
${fields.map((field) => input(field, false)).join("\n")}}
`,
    );
  }
  if (has("update")) {
    idResponse("Updated");
    request(
      `${kebab}-update`,
      `// A field left out does not change. GraphQL also lets an explicit null in,
// which ${fields.some(({ optional }) => optional) ? "clears an optional field and the domain refuses in the rest" : "the domain refuses"}.
@InputType("${E}UpdateInput")
export class ${E}UpdateGraphqlRequestDto {
  @Field(() => String)
  id!: string;

${fields.map((field) => input(field, true)).join("\n")}}
`,
    );
  }
  if (has("delete")) {
    idResponse("Deleted");
    request(
      `${kebab}-delete`,
      `@InputType("${E}DeleteInput")
export class ${E}DeleteGraphqlRequestDto {
  @Field(() => String)
  id!: string;
}
`,
    );
  }
  if (has("search")) {
    response(
      kebab,
      `@ObjectType("${E}")
export class ${E}GraphqlResponseDto {
  @Field(() => String)
  id!: string;

${fields
  .map((field) =>
    member(
      field.name,
      SCALARS[field.type],
      `${field.type === "date" ? "Date" : field.ts}${when(field.optional, " | null")}`,
      field.optional,
    ),
  )
  .join("\n")}
  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Int)
  version!: number;
}
`,
    );
    response(
      `${kebab}-page`,
      `@ObjectType("${E}Page")
export class ${E}PageGraphqlResponseDto {
  @Field(() => [${E}GraphqlResponseDto])
  items!: ${E}GraphqlResponseDto[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  pageSize!: number;
}
`,
    );
  }

  const operations = (["create", "update", "delete"] as const).filter(has);
  const title = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
  const methods = [
    ...operations.map(
      (operation) => `  @RequirePermissions(${constant}_PERMISSIONS.write)
  @Mutation(() => ${E}${title(operation)}dGraphqlResponseDto)
  ${operation}${E}(
    @Args("input", { type: () => ${E}${title(operation)}GraphqlRequestDto })
    input: ${E}${title(operation)}GraphqlRequestDto,
  ) {
    return this.commandBus.dispatch(new ${E}${title(operation)}Command(input));
  }`,
    ),
    ...(has("search")
      ? [
          `  @RequirePermissions(${constant}_PERMISSIONS.read)
  @Query(() => ${E}PageGraphqlResponseDto)
  ${plural.camel}(
    @CriteriaArg({
      fields: new FilterFieldRegistry(${constant}_FILTER_FIELDS),
      defaultPageSize: DEFAULT_PAGE_SIZE,
      maxPageSize: MAX_PAGE_SIZE,
    })
    criteria: Criteria,
  ) {
    return this.queryBus.ask(new ${E}FindByCriteriaQuery({ criteria }));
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
  ];
  const resolver = `${root}/resolvers/${kebab}/${kebab}.resolver`;
  const args = [
    ...(commands ? ["{ dispatch } as unknown as ICommandBus"] : []),
    ...(has("search") ? ["{ ask } as unknown as IQueryBus"] : []),
  ];
  const changed = fields[0]!;
  files.push(
    file(
      `${resolver}.ts`,
      `@Resolver()
export class ${E}Resolver {
  constructor(
${parameters.join("\n")}
  ) {}

${methods.join("\n\n")}
}
`,
      ["ICommandBus", "IQueryBus", "Criteria"],
    ),
    file(
      `${resolver}.spec.ts`,
      `describe("${E}Resolver", () => {
${when(has("update") || has("delete"), '  const id = "01890a5d-ac96-774b-bcce-b302099a8057";\n')}${when(commands, '  const dispatch = vi.fn().mockResolvedValue({ id: "1" });\n')}${when(has("search"), '  const ask = vi.fn().mockResolvedValue("page");\n')}  const resolver = new ${E}Resolver(
    ${args.join(",\n    ")},
  );

  beforeEach(() => vi.clearAllMocks());
${when(
  has("create"),
  `
  it("dispatches the input", async () => {
    await expect(
      resolver.create${E}({
${values(fields, first)}
      }),
    ).resolves.toEqual({ id: "1" });
    expect(dispatch.mock.calls[0]![0]).toBeInstanceOf(${E}CreateCommand);
  });
`,
)}${when(
        has("search"),
        `
  it("asks with the criteria of the arguments", async () => {
    const criteria = new Criteria();

    await expect(resolver.${plural.camel}(criteria)).resolves.toBe("page");

    expect(ask.mock.calls[0]![0].criteria).toBe(criteria);
  });
`,
      )}${when(
        has("update"),
        `
  it("dispatches the update", async () => {
    await resolver.update${E}({ id, ${changed.name}: ${JSON.stringify(changed.sample.a)} });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(${E}UpdateCommand);
    expect(command).toMatchObject({ ${e}Id: { value: id } });
  });
`,
      )}${when(
        has("delete"),
        `
  it("dispatches the delete", async () => {
    await resolver.delete${E}({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(${E}DeleteCommand);
    expect(command).toMatchObject({ ${e}Id: { value: id } });
  });
`,
      )}});
`,
    ),
  );
  return files;
}
