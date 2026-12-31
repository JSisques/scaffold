/** The fake client of the specs and stories, and the dates of the form. */
import type { IBody } from "../../output/imports.ts";
import { file, lines, when } from "../api/context.ts";
import type { IWebContext } from "./context.ts";

const util = (
  context: IWebContext,
  name: string,
  body: string,
  spec: string,
): IBody[] => {
  const path = `${context.web}/utils/${name}/${name}.util`;
  return [file(`${path}.ts`, body), file(`${path}.spec.ts`, spec)];
};

type Fake = "find" | "create" | "update" | "remove";

/** The functions that the fake takes, one for each operation. */
const fakes = ({ has }: IWebContext): Fake[] => [
  "find",
  ...(has("create") ? (["create"] as const) : []),
  ...(has("update") ? (["update"] as const) : []),
  ...(has("delete") ? (["remove"] as const) : []),
];

const FAKES: Record<Fake, { type: string; answer: string }> = {
  find: {
    type: "(query: string, signal?: AbortSignal) => Promise<unknown>",
    answer: "async () => ({ items: [], total: 0, page: 1, pageSize: 20 })",
  },
  create: {
    type: "(input: unknown) => Promise<unknown>",
    answer: 'async () => ({ id: "1" })',
  },
  update: {
    type: "(input: unknown) => Promise<unknown>",
    answer: 'async () => ({ id: "1" })',
  },
  remove: {
    type: "(input: unknown) => Promise<unknown>",
    answer: 'async () => ({ id: "1" })',
  },
};

const CLIENTS = {
  rest: ({ has }: IWebContext) => `    http: {
      get: (url: string, options: { signal?: AbortSignal }) =>
        find(url.slice(url.indexOf("?") + 1), options.signal),
${when(
  has("create"),
  `      post: (_url: string, options: { body: unknown }) => create(options.body),
`,
)}${when(
    has("update"),
    `      patch: (url: string, options: { body: object }) =>
        update({ id: url.slice(url.lastIndexOf("/") + 1), ...options.body }),
`,
  )}${when(
    has("delete"),
    `      delete: (url: string) =>
        remove({ id: url.slice(url.lastIndexOf("/") + 1) }),
`,
  )}    } as unknown as IHttpClient,`,
  trpc: ({ has, plural }: IWebContext) => `    trpc: {
      ${plural.camel}: {
        findByCriteria: {
          query: (input: object, options: { signal?: AbortSignal }) =>
            find(
              criteriaToQueryString(new Criteria(input as never)),
              options.signal,
            ),
        },
${when(has("create"), "        create: { mutate: create },\n")}${when(has("update"), "        update: { mutate: update },\n")}${when(has("delete"), "        delete: { mutate: remove },\n")}      },
    } as unknown as NonNullable<IDependencies["trpc"]>,`,
  graphql: ({ has, entity, plural }: IWebContext) => {
    const E = entity.pascal;
    const mutations = (["create", "update", "delete"] as const).filter(has);
    return `    graphql: {
      graphql: async (
        ${mutations.length > 0 ? "document" : "_document"}: string,
        { variables, signal }: IGraphQLRequestOptions,
      ) => {
${lines(
  mutations,
  (action) => `        if (document.includes("${action}${E}(")) {
          return { ${action}${E}: await ${action === "delete" ? "remove" : action}(variables?.["input"]) };
        }`,
)}
        return {
          ${plural.camel}: await find(
            criteriaToQueryString(
              new Criteria(variables?.["criteria"] as never),
            ),
            signal,
          ),
        };
      },
    } as unknown as IHttpClient,`;
  },
};

const DEPENDENCY = { rest: "http", trpc: "trpc", graphql: "graphql" };

/** A call of each function of the client, to see that it reaches its fake. */
const CALLS: Record<
  IWebContext["client"],
  (context: IWebContext) => Record<Fake, string>
> = {
  rest: ({ plural }) => ({
    find: `http!.get("/v1/${plural.kebab}?page=1", {})`,
    create: `http!.post("/v1/${plural.kebab}", { body: {} })`,
    update: `http!.patch("/v1/${plural.kebab}/1", { body: {} })`,
    remove: `http!.delete("/v1/${plural.kebab}/1")`,
  }),
  trpc: ({ plural }) => ({
    find: `trpc!.${plural.camel}.findByCriteria.query({}, {})`,
    create: `trpc!.${plural.camel}.create.mutate({} as never)`,
    update: `trpc!.${plural.camel}.update.mutate({} as never)`,
    remove: `trpc!.${plural.camel}.delete.mutate({} as never)`,
  }),
  graphql: ({ entity }) => ({
    find: `graphql!.graphql("query", {})`,
    create: `graphql!.graphql("create${entity.pascal}(", {})`,
    update: `graphql!.graphql("update${entity.pascal}(", {})`,
    remove: `graphql!.graphql("delete${entity.pascal}(", {})`,
  }),
};

function fakeClient(context: IWebContext): IBody[] {
  const { entity, plural, many, client } = context;
  const E = entity.pascal;
  const list = fakes(context);
  const calls = CALLS[client](context);
  const dependency = DEPENDENCY[client];
  return util(
    context,
    `fake-${entity.kebab}-client`,
    `interface IFake${plural.pascal} {
${lines(
  list,
  (fake) =>
    `${when(fake === "find", "  /** Gets the criteria as a query string, whatever the client. */\n")}  readonly ${fake}?: ${FAKES[fake].type};`,
)}
}

/** The ${many} of the api for the specs and the stories of \`${context.context.kebab}\`. */
export function fake${E}Client({
${lines(list, (fake) => `  ${fake} = ${FAKES[fake].answer},`)}
}: IFake${plural.pascal} = {}): Pick<IDependencies, "${dependency}"> {
  return {
${CLIENTS[client](context)}
  };
}
`,
    `describe("fake${E}Client", () => {
  it("gives each call to its fake", async () => {
${lines(list, (fake) => `    const ${fake} = vi.fn().mockResolvedValue("${fake}");`)}
    const { ${dependency} } = fake${E}Client({ ${list.join(", ")} });

${lines(
  list,
  (fake) => `    await ${calls[fake]};
    expect(${fake}).toHaveBeenCalledOnce();`,
)}
  });
});
`,
  );
}

function localDateTime(context: IWebContext): IBody[] {
  return util(
    context,
    "to-local-date-time",
    `const pad = (value: number, length = 2) =>
  String(value).padStart(length, "0");

/**
 * A date of the api as a \`datetime-local\` control writes it: in the time of the
 * user, with its seconds only when it has them, so nothing is lost.
 */
export function toLocalDateTime(iso: string): string {
  const date = new Date(iso);
  const day = \`\${pad(date.getFullYear(), 4)}-\${pad(date.getMonth() + 1)}-\${pad(date.getDate())}\`;
  const time = \`\${pad(date.getHours())}:\${pad(date.getMinutes())}\`;
  // The shortest form, as a control gives it back.
  const fraction = pad(date.getMilliseconds(), 3).replace(/0+$/, "");
  if (date.getSeconds() === 0 && fraction === "") return \`\${day}T\${time}\`;
  const seconds = pad(date.getSeconds());
  return \`\${day}T\${time}:\${seconds}\${fraction && \`.\${fraction}\`}\`;
}
`,
    `describe("toLocalDateTime", () => {
  it("writes the time of the user", () => {
    const date = new Date(2026, 0, 2, 3, 4);

    expect(toLocalDateTime(date.toISOString())).toBe("2026-01-02T03:04");
  });

  it("writes a fraction of a second in its shortest form", () => {
    const date = new Date(2026, 0, 2, 3, 4, 0, 500);

    expect(toLocalDateTime(date.toISOString())).toBe("2026-01-02T03:04:00.5");
  });

  it.each([
    "2026-01-02T03:04:00.000Z",
    "2026-07-08T09:10:11.000Z",
    "2026-12-31T23:59:59.999Z",
  ])("loses nothing of %s", (iso) => {
    expect(new Date(toLocalDateTime(iso)).toISOString()).toBe(iso);
  });
});
`,
  );
}

/** Whether the form writes a date. */
export const needsDates = ({ fields, has }: IWebContext) =>
  (has("create") || has("update")) &&
  fields.some(({ type }) => type === "date");

export function utilFiles(context: IWebContext): IBody[] {
  return [
    ...fakeClient(context),
    ...(needsDates(context) ? localDateTime(context) : []),
  ];
}
