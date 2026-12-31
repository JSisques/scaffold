/** The table of the list, with a column for each field. */
import type { IBody } from "../../output/imports.ts";
import { file, lines, when } from "../api/context.ts";
import { literal } from "../api/samples.ts";
import {
  dataType,
  record,
  type IWebContext,
  type IWebField,
} from "./context.ts";

const DATE_TIME = `{ dateStyle: "medium", timeStyle: "short" }`;

/** Whether a row can have nothing to show in a column. */
const canBeEmpty = (field: IWebField) =>
  field.optional || field.type === "string";

/** What a cell shows of the value of a field. */
function cell(context: IWebContext, field: IWebField): string {
  const value = `row.${field.name}`;
  if (field.type === "string") {
    return `<span className="line-clamp-2 min-w-32 break-all">{${value} || EMPTY}</span>`;
  }
  const shown = {
    integer: `${value}.toLocaleString(language, { maximumFractionDigits: 20 })`,
    number: `${value}.toLocaleString(language, { maximumFractionDigits: 20 })`,
    boolean: `(${value} ? t("${context.textKey("List.yes")}") : t("${context.textKey("List.no")}"))`,
    date: `new Date(${value}).toLocaleString(language, ${DATE_TIME})`,
  }[field.type];
  return field.optional ? `${value} === null ? EMPTY : ${shown}` : shown;
}

/** The text of a cell of `a`, as a test in English writes it. */
export function shownText(field: IWebField): string {
  switch (field.type) {
    case "string":
      return literal(field.a);
    case "integer":
    case "number":
      return JSON.stringify(
        new Intl.NumberFormat("en", { maximumFractionDigits: 20 }).format(
          field.a as number,
        ),
      );
    case "boolean":
      return '"Yes"';
    case "date":
      return `new Date(${literal(field.a)}).toLocaleString("en", ${DATE_TIME})`;
  }
}

function component(context: IWebContext): string {
  const { entity, fields, has, textKey, prop } = context;
  const E = entity.pascal;
  const actions = has("update") || has("delete");
  const columns = fields.map(
    (field) => `        {
          id: "${field.name}",
          header: t("${textKey(`List.columns.${field.name}`)}"),
${when(field.sortable, `          sortField: "${field.name}",\n`)}          cell: (row) => ${cell(context, field)},
        },`,
  );
  return `export interface I${E}TableRow {
  readonly id: string;
${lines(fields, (field) => `  readonly ${field.name}: ${dataType(field)};`)}
  /** The date as the api writes it. */
  readonly createdAt: string;
}

export type I${E}TableProps = Pick<
  IDataTableProps<I${E}TableRow>,
  "list" | "query"
>;

${when(fields.some(canBeEmpty), '// What a cell shows when its field has no value.\nconst EMPTY = "—";\n\n')}export function ${E}Table({ list, query }: I${E}TableProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage;

  return (
    <DataTable
      list={list}
      query={query}
      rowKey={(row) => row.id}
      columns={[
${columns.join("\n")}
        {
          id: "createdAt",
          header: t("${textKey("List.columns.createdAt")}"),
          sortField: "createdAt",
          cell: (row) => new Date(row.createdAt).toLocaleDateString(language),
        },
${when(
  actions,
  `        {
          // No field can have a name with a dash.
          id: "row-actions",
          header: t("${textKey("List.actions")}"),
          cell: (row) => (
            <div className="flex gap-2">
${when(has("update"), `              <${E}UpdateDialog ${prop}={row} />\n`)}${when(has("delete"), `              <${E}DeleteDialog ${prop}={row} />\n`)}            </div>
          ),
        },
`,
)}      ]}
      empty={<Empty title={t("${textKey("List.empty")}")} />}
      labels={{
        table: t("${textKey("List.table")}"),
        loading: t("${textKey("List.loading")}"),
        updating: t("${textKey("List.updating")}"),
        error: translateError(t, query.error),
        retry: t("errorMessage.retry"),
        nav: t("${textKey("List.pages.name")}"),
        previous: t("${textKey("List.pages.previous")}"),
        next: t("${textKey("List.pages.next")}"),
        status: (page, total) =>
          t("${textKey("List.pages.status")}", { page, total }),
      }}
    />
  );
}
`;
}

/** A list and its page, as the table gets them. */
const listAndQuery = (prop: string, spies: boolean) => {
  const fn = spies ? "vi.fn()" : "() => {}";
  return `  const list = {
    requestedCriteria: { filters: [], sorts: [], pagination: null }${when(!spies, " as never")},
    setSorts: ${fn},
    setPage: ${fn},
  };
  const query = {
    data: toPageViewModel({ items: [${prop}], total: 1, page: 1, pageSize: 20 }),
    error: null,
    isFetching: false,
    isPlaceholderData: false,
    refetch: ${fn},
  };`;
};

function spec(context: IWebContext): string {
  const { entity, fields, has, prop, name } = context;
  const E = entity.pascal;
  const label = name ? String(name.a) : "1";
  const optional = fields.filter(({ optional }) => optional);
  const sortable = fields.filter((field) => field.sortable);
  const render = `    render(<${E}Table list={list as never} query={query} />);`;
  return `const ${prop} = {
  id: "1",
${record(fields)}
  createdAt: new Date(2026, 0, 2).toISOString(),
};

function renderTable(row: I${E}TableRow = ${prop}) {
${listAndQuery("row", true)}
${render}
  return list;
}

describe("${E}Table", () => {
${when(
  has("update") || has("delete"),
  `  it("offers the actions of each ${entity.words}", () => {
    renderTable();

    expect(
      screen.getAllByRole("columnheader", { name: "Actions" }),
    ).not.toHaveLength(0);
${when(has("update"), `    expect(\n      screen.getByRole("button", { name: ${JSON.stringify(`Edit ${label}`)} }),\n    ).toBeDefined();\n`)}${when(has("delete"), `    expect(\n      screen.getByRole("button", { name: ${JSON.stringify(`Delete ${label}`)} }),\n    ).toBeDefined();\n`)}  });

`,
)}  it("shows the values of each field", () => {
    renderTable();

    for (const name of [
${lines(fields, (field) => `      ${shownText(field)},`)}
      "1/2/2026",
    ]) {
      expect(screen.getAllByRole("cell", { name })).not.toHaveLength(0);
    }
  });
${when(
  optional.length > 0,
  `
  it("marks a field without value", () => {
    renderTable({
      ...${prop},
${lines(optional, ({ name }) => `      ${name}: null,`)}
    });

    expect(screen.getAllByRole("cell", { name: "—" })).toHaveLength(${optional.length});
  });
`,
)}
  it("sorts by its columns", async () => {
    const list = renderTable();
    const user = userEvent.setup();

${lines(sortable, (field) => `    await user.click(\n      screen.getAllByRole("button", { name: ${JSON.stringify(field.label)} })[0]!,\n    );`)}
    await user.click(screen.getAllByRole("button", { name: "Created" }).at(-1)!);

    expect(list.setSorts.mock.calls).toEqual([
${lines(
  [...sortable.map(({ name }) => name), "createdAt"],
  (field) => `      [[{ field: "${field}", direction: "asc" }]],`,
)}
    ]);
  });
});
`;
}

export function tableFiles(context: IWebContext): IBody[] {
  const { web, entity, fields, has, prop } = context;
  const E = entity.pascal;
  const name = `${entity.kebab}-table`;
  const path = `${web}/components/${name}/${name}.component`;
  const actions = has("update") || has("delete");
  return [
    file(`${path}.tsx`, component(context)),
    file(`${path}.spec.tsx`, spec(context)),
    file(
      `${path}.stories.tsx`,
      `export default {
  component: ${E}Table,
${when(actions, `  parameters: { dependencies: fake${E}Client() },\n`)}} satisfies Meta<typeof ${E}Table>;

export function Default() {
  const ${prop} = {
    id: "1",
${record(fields)}
    createdAt: "2026-01-02T03:04:05.000Z",
  };
${listAndQuery(prop, false)}

  return <${E}Table list={list} query={query} />;
}
`,
    ),
  ];
}
