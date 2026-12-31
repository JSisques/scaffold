/** The screen of the list, which is all that the route shows. */
import type { IBody } from "../../output/imports.ts";
import { file, when } from "../api/context.ts";
import { record, type IWebContext } from "./context.ts";

const screenPath = ({ web, entity }: IWebContext) =>
  `${web}/screens/${entity.kebab}-list/${entity.kebab}-list.screen`;

/** The module of the screen, as `app.tsx` imports it. */
export const screenModule = (context: IWebContext) =>
  screenPath(context).replace("apps/web/src/", "@/");

function component(context: IWebContext): string {
  const { entity, has, search, textKey } = context;
  const E = entity.pascal;
  const title = `<h1 className="text-2xl font-semibold">{t("${textKey("List.title")}")}</h1>`;
  return `export function ${E}ListScreen() {
  const { t } = useTranslation();
  const { list, query } = use${E}List();
${when(search, `  const [search, setSearch] = useTextFilter(list, "${search?.name}");\n`)}
  return (
    <div className="flex flex-col gap-4">
${
  has("create")
    ? `      <div className="flex items-center justify-between gap-4">
        ${title}
        <${E}CreateDialog />
      </div>`
    : `      ${title}`
}
${when(
  search,
  `      <Field label={t("${textKey("List.filter")}")}>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
`,
)}      <${E}Table list={list} query={query} />
    </div>
  );
}
`;
}

function spec(context: IWebContext): string {
  const { entity, has, search, fields, many, prop } = context;
  const E = entity.pascal;
  const { words } = entity;
  const first = fields[0]!;
  const filtered = search
    ? `

    await user.type(
      screen.getByRole("textbox", { name: ${JSON.stringify(`Filter by ${search.label.toLowerCase()}`)} }),
      "Hel",
    );
    await waitFor(() =>
      expect(asked()).toBe(
        "filter[${search.name}][contains]=Hel&sort=createdAt&page=1&pageSize=20",
      ),
    );`
    : "";
  return `const ${prop} = {
  id: "1",
${record(fields)}
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};

// What the table writes of its date of creation.
const created = new Date(${prop}.createdAt).toLocaleDateString("en");

const page = (items: (typeof ${prop})[], total = items.length, number = 1) => ({
  items,
  total,
  page: number,
  pageSize: 20,
});

function renderScreen(find: (query: string) => Promise<unknown>) {
  render(
    <TestProviders dependencies={fake${E}Client({ find })}>
      <${E}ListScreen />
    </TestProviders>,
  );
}

describe("${E}ListScreen", () => {
  it("shows that it is loading", () => {
    renderScreen(() => new Promise(() => {}));

    expect(screen.getByRole("status").textContent).toBe("Loading ${many}…");
  });

  it("shows that there are no ${many}", async () => {
    renderScreen(async () => page([]));

    expect(await screen.findByText("No ${many} found")).toBeDefined();
    expect(
      screen.getAllByRole("columnheader", { name: ${JSON.stringify(first.label)} }),
    ).not.toHaveLength(0);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
${when(
  has("create"),
  `
  it("offers to create ${context.one}", () => {
    renderScreen(async () => page([]));

    expect(screen.getByRole("button", { name: ${JSON.stringify(`New ${words}`)} })).toBeDefined();
  });
`,
)}
  it("shows an error, and the ${many} after a retry", async () => {
    const find = vi
      .fn()
      .mockRejectedValueOnce(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 500,
          detail: "boom",
          code: "INTERNAL_ERROR",
        }),
      )
      .mockResolvedValue(page([${prop}]));
    renderScreen(find);

    await userEvent.click(
      await screen.findByRole("button", { name: "Try again" }),
    );

    expect(
      await screen.findAllByRole("cell", { name: created }),
    ).not.toHaveLength(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the ${many} and says that it updates while another page loads", async () => {
    const find = vi
      .fn()
      .mockResolvedValueOnce(page([${prop}], 41))
      .mockReturnValue(new Promise(() => {}));
    renderScreen(find);

    await userEvent.click(await screen.findByRole("button", { name: "Next" }));

    expect(await screen.findByText("Updating ${many}…")).toBeDefined();
    expect(screen.getAllByRole("cell", { name: created })).not.toHaveLength(0);
  });

  it("asks for the ${search ? "filter, sort" : "sort"} and page that the user chooses", async () => {
    const find = vi.fn(async (query: string) =>
      page([${prop}], 41, Number(new URLSearchParams(query).get("page"))),
    );
    renderScreen(find);
    const user = userEvent.setup();
    const asked = () => find.mock.lastCall![0];

    await user.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(asked()).toBe("page=2&pageSize=20"));

    await user.click(screen.getAllByRole("button", { name: "Created" }).at(-1)!);
    await waitFor(() =>
      expect(asked()).toBe("sort=createdAt&page=1&pageSize=20"),
    );${filtered}
  });
});
`;
}

export function screenFiles(context: IWebContext): IBody[] {
  const { entity, prop, fields } = context;
  const E = entity.pascal;
  const path = screenPath(context);
  return [
    file(`${path}.tsx`, component(context)),
    file(`${path}.spec.tsx`, spec(context)),
    file(
      `${path}.stories.tsx`,
      `const ${prop} = {
  id: "1",
${record(fields)}
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};

function dependencies(items: (typeof ${prop})[]) {
  return fake${E}Client({
    find: async () => ({ items, total: items.length, page: 1, pageSize: 20 }),
  });
}

export default {
  component: ${E}ListScreen,
  parameters: { dependencies: dependencies([${prop}]) },
} satisfies Meta<typeof ${E}ListScreen>;

export function Default() {
  return <${E}ListScreen />;
}

export function Empty() {
  return <${E}ListScreen />;
}

Empty.parameters = { dependencies: dependencies([]) };
`,
    ),
  ];
}
