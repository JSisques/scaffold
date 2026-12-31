/** The test of the context in a browser, against the api. */
import type { IBody } from "../../output/imports.ts";
import { file, lines, when } from "../api/context.ts";
import {
  changeable,
  LOCAL_A,
  LOCAL_B,
  type IWebContext,
  type IWebField,
} from "./context.ts";

const json = (value: unknown) => JSON.stringify(value);

/** The control of a field in an open dialog. */
function locator(field: IWebField): string {
  const label = json(field.label);
  if (field.control === "datetime") {
    return `dialog.getByLabel(${label}, { exact: true })`;
  }
  const role = {
    text: "textbox",
    textarea: "textbox",
    number: "spinbutton",
    checkbox: "checkbox",
    select: "combobox",
  }[field.control];
  return `dialog.getByRole("${role}", { name: ${label}, exact: true })`;
}

/** What a control holds for a value, as code. */
const held = (field: IWebField, which: "a" | "b") =>
  field.control === "datetime"
    ? json(which === "a" ? LOCAL_A : LOCAL_B)
    : json(String(field[which]));

function write(field: IWebField, which: "a" | "b", value?: string): string {
  switch (field.control) {
    case "checkbox":
      return `await ${locator(field)}.${field[which] ? "check" : "uncheck"}();`;
    case "select":
      return `await ${locator(field)}.selectOption(${held(field, which)});`;
    default:
      return `await ${locator(field)}.fill(${value ?? held(field, which)});`;
  }
}

function read(field: IWebField, which: "a" | "b", value?: string): string {
  return field.control === "checkbox"
    ? `await expect(${locator(field)}).toBeChecked({ checked: ${String(field[which])} });`
    : `await expect(${locator(field)}).toHaveValue(${value ?? held(field, which)});`;
}

function test(context: IWebContext): string {
  const { entity, plural, fields, has, search, name, title, many } = context;
  const { words } = entity;
  const create = has("create");
  const update = has("update");
  const remove = has("delete");
  // Without a search box, the newest ones have to be in the first page.
  const url = `/${plural.kebab}${search ? "" : "?sort=-createdAt"}`;
  const required = !name ? "" : `name: string`;
  const changed =
    changeable(fields.filter((field) => field !== name)) ??
    (name ? changeable([name]) : undefined);
  const renames = changed !== undefined && changed === name;
  const clearable = fields.filter(
    (field) => field.optional && field.control !== "checkbox" && field !== name,
  );
  const value = (field: IWebField) => (field === name ? "name" : undefined);
  const dialog = (role: string, text: string) =>
    `page.getByRole("${role}", { name: ${json(text)} })`;
  const editDialog = dialog("dialog", `Edit ${words}`);
  const named = name ? "name" : "";
  const openRecord = (action: "Edit" | "Delete") =>
    name
      ? `await record(page, name)
    .getByRole("button", { name: \`${action} \${name}\` })
    .click();`
      : `await record(page)
    .getByRole("button", { name: /^${action} / })
    .click();`;
  const edited = renames ? "after" : named;
  const creating = create
    ? `
async function create(page: Page${when(name, `, ${required}`)}) {
  await page.getByRole("button", { name: ${json(`New ${words}`)} }).click();
  const dialog = ${dialog("dialog", `New ${words}`)};
${lines(fields, (field) => `  ${write(field, "a", value(field))}`)}
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
}
`
    : "";
  const editing =
    create && update
      ? `
async function edit(page: Page${when(name, `, ${required}`)}) {
  ${openRecord("Edit")}
  return ${editDialog};
}
`
      : "";
  const start = (value: string) =>
    name && search
      ? `  await filter(page).fill(${value});
`
      : "";
  const setup = name
    ? `  const name = unique();
${start("name")}  await create(page, name);
`
    : "  await create(page);\n";
  const tests = [
    `test("shows the list", async ({ page }) => {
  await expect(
    page.getByRole("heading", { name: ${json(title)} }),
  ).toBeVisible();
  await expect(table(page)).toBeVisible();
${when(
  search,
  `
  await filter(page).fill(unique());

  await expect(page.getByText(${json(`No ${many} found`)})).toBeVisible();
`,
)}});`,
    ...(create
      ? [
          `test("creates ${context.one} and shows it in the list", async ({ page }) => {
${setup}
  await expect(record(page${when(name, ", name")})).toBeVisible();
});`,
        ]
      : []),
    ...(create && update && changed
      ? [
          `test("edits ${context.one} and keeps the other values", async ({ page }) => {
${setup}
  const dialog = await edit(page${when(name, ", name")});
${lines(fields, (field) => `  ${read(field, "a", value(field))}`)}
${when(renames, "  const after = unique();\n")}  ${write(changed, "b", changed === name ? "after" : undefined)}
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
${when(renames && search, "  await filter(page).fill(after);\n")}
  await edit(page${when(name, `, ${edited}`)});
${lines(fields, (field) =>
  field === changed
    ? `  ${read(field, "b", field === name ? "after" : undefined)}`
    : `  ${read(field, "a", value(field))}`,
)}
});`,
        ]
      : []),
    ...(create && update && clearable.length > 0
      ? [
          `test("clears the optional fields", async ({ page }) => {
${setup}
  const dialog = await edit(page${when(name, ", name")});
${lines(clearable, (field) =>
  field.control === "select"
    ? `  await ${locator(field)}.selectOption("");`
    : `  await ${locator(field)}.fill("");`,
)}
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  await expect(record(page${when(name, ", name")})).toContainText("—");
  await edit(page${when(name, ", name")});
${lines(clearable, (field) => `  await expect(${locator(field)}).toHaveValue("");`)}
});`,
        ]
      : []),
    ...(create && remove
      ? [
          `test("deletes ${context.one} after a confirmation", async ({ page }) => {
${setup}${
            name
              ? ""
              : `  const button = record(page).getByRole("button", { name: /^Delete / });
  const label = (await button.getAttribute("aria-label"))!;
`
          }
  ${openRecord("Delete")}
  const dialog = ${dialog("alertdialog", `Delete ${words}`)};
  await dialog.getByRole("button", { name: "Delete" }).click();

  await expect(dialog).toBeHidden();
  await expect(
    ${name ? "record(page, name)" : 'page.getByRole("button", { name: label, exact: true })'},
  ).toBeHidden();
});`,
        ]
      : []),
    ...(create && search
      ? [
          `test("searches, and keeps the search after a reload", async ({ page }) => {
  const kept = unique();
  const other = unique();
  await create(page, kept);
  await create(page, other);

  await filter(page).fill(kept);
  // The search reaches the URL a moment after it is written.
  await expect(page).toHaveURL(new RegExp(kept));
  await page.reload();

  await expect(filter(page)).toHaveValue(kept);
  await expect(record(page, kept)).toBeVisible();
  await expect(record(page, other)).toBeHidden();
});`,
        ]
      : []),
    `test("shows its texts in Spanish", async ({ page }) => {
  await page.getByRole("combobox", { name: "Language" }).selectOption("es");

  await expect(
    page.getByRole("columnheader", { name: "Fecha de creación" }),
  ).toBeVisible();
${when(
  search,
  `  await expect(
    page.getByRole("textbox", { name: ${json(`Filtrar por ${search?.label.toLowerCase()}`)} }),
  ).toBeVisible();
`,
)}${when(
      create,
      `  await page.getByRole("button", { name: ${json(`Crear ${words}`)} }).click();
  const dialog = ${dialog("dialog", `Crear ${words}`)};
  await expect(dialog.getByRole("button", { name: "Crear" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cerrar" })).toBeVisible();
`,
    )}});`,
  ];
  const min = name?.min ?? 0;
  const max = Math.min(name?.max ?? 32, 32);
  const steps = `${creating}${tests.some((test) => /\bedit\(/.test(test)) ? editing : ""}
${when(!name, '// The newest row is the one of the test that runs, so they run one by one.\ntest.describe.configure({ mode: "serial" });\n\n')}test.beforeEach(async ({ page }) => {
  await page.goto("${url}");
  await signIn(page);
});

${tests.join("\n\n")}
`;
  // Only the helpers that the tests call: the lint rejects the others.
  const record = name
    ? `const record = (page: Page, name: string) =>
  table(page).getByRole("row", { name });`
    : `// Without a text to find it by, the newest one is the first row.
const record = (page: Page) => table(page).getByRole("row").nth(1);`;
  const filter = `const filter = (page: Page) =>
  page.getByRole("textbox", { name: ${json(`Filter by ${search?.label.toLowerCase()}`)} });`;
  const unique = `// A text that no other run writes, within the limits of the field.
const unique = () =>
  ${min > 32 ? `randomUUID().replaceAll("-", "").padEnd(${min}, "x")` : `randomUUID().replaceAll("-", "").slice(0, ${max})`};`;
  const helpers = [
    `const table = (page: Page) =>
  page.getByRole("table", { name: ${json(title)} });`,
    ...(/\brecord\(/.test(steps) ? [record] : []),
    ...(/\bfilter\(/.test(steps) ? [filter] : []),
    ...(/\bunique\(/.test(steps) ? [unique] : []),
  ];
  return `${helpers.join("\n\n")}\n${steps}`;
}

export const e2eFiles = (context: IWebContext): IBody[] => [
  file(`apps/e2e/tests/${context.context.kebab}.spec.ts`, test(context)),
];
