/** The hooks of the list and of each command, with their specs. */
import type { IBody } from "../../output/imports.ts";
import { file, lines } from "../api/context.ts";
import { literal } from "../api/samples.ts";
import { record, type IWebContext } from "./context.ts";

const hook = (
  context: IWebContext,
  action: string,
  body: string,
  spec: string,
): IBody[] => {
  const name = `use-${context.entity.kebab}-${action}`;
  const path = `${context.web}/hooks/${name}/${name}.hook`;
  return [file(`${path}.ts`, body), file(`${path}.spec.ts`, spec)];
};

function listHook(context: IWebContext): IBody[] {
  const { entity, plural, fields, search, many } = context;
  const { pascal: E, constant } = entity;
  const filters = [
    ...fields
      .filter(({ sortable }) => sortable)
      .map(
        (field) => `${field.name}: ${field === search ? '["contains"]' : "[]"}`,
      ),
    "createdAt: []",
  ];
  return hook(
    context,
    "list",
    `// What the API accepts. It gives 20 ${many} by default and 100 at most.
const listOptions: IListOptions = {
  fields: new FilterFieldRegistry({
${lines(filters, (filter) => `    ${filter},`)}
  }),
  defaultPageSize: 20,
  maxPageSize: 100,
};

export function use${E}List() {
  const dependencies = useDependencies();
  const list = useListState(useListUrl(), listOptions);
  const query = usePaginatedQuery({
    queryKey: createQueryKeys(${constant}_QUERY_RESOURCE).list(list.criteria),
    queryFn: ({ signal }) => find${plural.pascal}(dependencies, list.criteria, signal),
  });

  return { list, query };
}
`,
    `describe("use${E}List", () => {
  it("loads the page that the URL asks for", async () => {
    const find = vi
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 20 });
    const dependencies = fake${E}Client({ find });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, {
        dependencies,
        url: "/?sort=createdAt&page=2",
        children,
      });

    const { result } = renderHook(use${E}List, { wrapper });
    await waitFor(() => expect(result.current.query.data?.page).toBe(2));

    const [query, signal] = find.mock.calls[0]!;
    expect(query).toBe("sort=createdAt&page=2&pageSize=20");
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});
`,
  );
}

function commandHook(
  context: IWebContext,
  action: "create" | "update" | "delete",
): IBody[] {
  const { entity, plural, fields, many, prop } = context;
  const { pascal: E, constant } = entity;
  const Action = action.charAt(0).toUpperCase() + action.slice(1);
  const type = action === "create" ? `INew${E}` : `I${E}${Action}`;
  const changed = fields[0]!;
  const input = {
    create: `{
${record(fields)}
    }`,
    update: `{ id: "1", ${changed.name}: ${literal(changed.b)} }`,
    delete: `{ id: "1" }`,
  }[action];
  const fake = action === "delete" ? "remove" : action;
  return hook(
    context,
    action,
    `export function use${E}${Action}() {
  const dependencies = useDependencies();

  return useMutation({
    mutationFn: (${prop}: ${type}) => ${action}${E}(dependencies, ${prop}),
    meta: { invalidates: [createQueryKeys(${constant}_QUERY_RESOURCE).all] },
  });
}
`,
    `describe("use${E}${Action}", () => {
  it("sends the ${action} and invalidates the lists of ${many}", async () => {
    const ${fake} = vi.fn().mockResolvedValue({ id: "1" });
    const dependencies = fake${E}Client({ ${fake} });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, { dependencies, children });
    const { result } = renderHook(
      () => ({ command: use${E}${Action}(), client: useQueryClient() }),
      { wrapper },
    );
    const invalidate = vi.spyOn(result.current.client, "invalidateQueries");

    await act(() => result.current.command.mutateAsync(${input}));

    expect(${fake}.mock.calls).toStrictEqual([[${input}]]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["${plural.kebab}"] });
  });
});
`,
  );
}

export function hookFiles(context: IWebContext): IBody[] {
  return [
    ...listHook(context),
    ...(["create", "update", "delete"] as const)
      .filter(context.has)
      .flatMap((action) => commandHook(context, action)),
  ];
}
