/** The dialogs of each command that the list has. */
import type { IBody } from "../../output/imports.ts";
import { file, lines, when } from "../api/context.ts";
import { literal } from "../api/samples.ts";
import {
  changeable,
  controlHelpers,
  fill,
  record,
  sent,
  typed,
  type IWebContext,
  type IWebField,
} from "./context.ts";

const dialog = (
  context: IWebContext,
  action: string,
  body: string,
  spec: string,
  stories: string,
): IBody[] => {
  const name = `${context.entity.kebab}-${action}-dialog`;
  const path = `${context.web}/components/${name}/${name}.component`;
  return [
    file(`${path}.tsx`, body),
    file(`${path}.spec.tsx`, spec),
    file(`${path}.stories.tsx`, stories),
  ];
};

const stories = (component: string, client: string, element: string) =>
  `export default {
  component: ${component},
  parameters: { dependencies: ${client}() },
} satisfies Meta<typeof ${component}>;

export function Default() {
  return ${element};
}
`;

function createDialog(context: IWebContext): IBody[] {
  const { entity, fields, textKey } = context;
  const E = entity.pascal;
  const component = `${E}CreateDialog`;
  const body = `function ${E}CreateForm({ onCreated }: { onCreated: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = use${E}Create();

  return (
    <${E}Form
      submitLabel={t("${textKey("Create.submit")}")}
      isPending={isPending}
      onSubmit={({ values, onError }) =>
        mutate(values, { onSuccess: onCreated, onError })
      }
    />
  );
}

export function ${component}() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        {t("${textKey("Create.open")}")}
      </DialogTrigger>
      <DialogContent closeLabel={t("${textKey("Create.close")}")}>
        <DialogTitle>{t("${textKey("Create.open")}")}</DialogTitle>
        <${E}CreateForm onCreated={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
`;
  // A field that shows its error as text shows.
  const target = fields.find(
    ({ control }) => control !== "checkbox" && control !== "select",
  );
  const other = fields.find((field) => field !== target);
  const fillAll = lines(fields, (field) => `  ${fill(field, "a")}`);
  const tests = `async function open(create = vi.fn().mockResolvedValue({ id: "1" })) {
  const user = userEvent.setup();
  render(
    <TestProviders dependencies={fake${E}Client({ create })}>
      <${component} />
    </TestProviders>,
  );
  await user.click(screen.getByRole("button", { name: ${JSON.stringify(`New ${entity.words}`)} }));
  return { user, create };
}

const submit = () => screen.getByRole("button", { name: "Create" });

function fillForm() {
${fillAll}
}

function problem(
  issues: { detail: string; pointer?: string; code?: string }[],
) {
  return new ProblemDetailsError({
    type: "about:blank",
    title: "Bad Request",
    status: 400,
    detail: "Invalid",
    code: issues.length > 0 ? "INVALID_REQUEST" : "INVALID_STRING",
    issues,
  });
}

describe("${component}", () => {
  it("sends the ${entity.words} and closes", async () => {
    const { user, create } = await open();

    fillForm();
    await user.click(submit());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(create.mock.calls).toStrictEqual([
      [
        {
${record(fields, (field) => sent(field, "a"))}
        },
      ],
    ]);
  });
${when(
  target,
  `
  it("shows the error of a field on that field", async () => {
    const error = problem([
      {
        detail: "server text",
        pointer: "#/${target?.name}",
        code: "INVALID_STRING",
      },
    ]);
    const { user } = await open(vi.fn().mockRejectedValue(error));

    fillForm();
    await user.click(submit());

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).not.toContain("server text");
    expect(
      control(${JSON.stringify(target?.label)}).getAttribute("aria-describedby"),
    ).toContain(alert.id);
    expect(control(${JSON.stringify(target?.label)}).getAttribute("aria-invalid")).toBe("true");
${when(other, `    expect(control(${JSON.stringify(other?.label)}).getAttribute("aria-invalid")).not.toBe("true");\n`)}  });
`,
)}
  it("shows an error without a field on the form", async () => {
    const { user } = await open(vi.fn().mockRejectedValue(problem([])));

    fillForm();
    await user.click(submit());

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).not.toBe("");
    expect(screen.getByRole("dialog")).toBeDefined();
  });
});
`;
  return dialog(
    context,
    "create",
    body,
    `${controlHelpers(tests)}${tests}`,
    stories(component, `fake${E}Client`, `<${component} />`),
  );
}

/** What the spec of the update expects in the control of a field. */
function expectValue(field: IWebField): string {
  const control = `control(${JSON.stringify(field.label)})`;
  if (field.control === "checkbox") {
    return `expect(${control}.checked).toBe(${String(field.a)});`;
  }
  const value =
    field.control === "datetime"
      ? `toLocalDateTime(${literal(field.a)})`
      : field.control === "number" || field.control === "select"
        ? typed(field, "a")
        : literal(field.a);
  return `expect(${control}.value).toBe(${value});`;
}

function updateDialog(context: IWebContext): IBody[] {
  const { entity, fields, prop, name, textKey } = context;
  const { pascal: E, words, constant } = entity;
  const component = `${E}UpdateDialog`;
  const label = name ? String(name.a) : "1";
  const body = `export interface I${component}Props {
  readonly ${prop}: Readonly<I${E}Data> & { readonly id: string };
}

function ${E}UpdateForm({
  ${prop},
  onDone,
}: I${component}Props & { onDone: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = use${E}Update();

  return (
    <${E}Form
      defaultValues={${prop}}
      submitLabel={t("${textKey("Update.submit")}")}
      isPending={isPending}
      onSubmit={({ changes, onError }) => {
        if (Object.keys(changes).length === 0) {
          onDone();
          return;
        }
        mutate({ id: ${prop}.id, ...changes }, { onSuccess: onDone, onError });
      }}
    />
  );
}

export function ${component}({ ${prop} }: I${component}Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={t("${textKey(`Update.open${E}`)}", {
              name: ${naming(context)},
            })}
          />
        }
      >
        {t("${textKey("Update.open")}")}
      </DialogTrigger>
      <DialogContent closeLabel={t("${textKey("Update.close")}")}>
        <DialogTitle>{t("${textKey("Update.title")}")}</DialogTitle>
        <${E}UpdateForm ${prop}={${prop}} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
`;
  const changed = changeable(fields);
  const stored = `const ${prop} = {
  id: "1",
${record(fields)}
};

`;
  const tests = `async function open(update = vi.fn().mockResolvedValue({ id: "1" })) {
  const user = userEvent.setup();
  render(
    <TestProviders dependencies={fake${E}Client({ update })}>
      <${component} ${prop}={${prop}} />
    </TestProviders>,
  );
  const trigger = screen.getByRole("button", { name: ${JSON.stringify(`Edit ${label}`)} });
  await user.click(trigger);
  return { user, update, trigger };
}

const save = () => screen.getByRole("button", { name: "Save" });
const closed = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

describe("${component}", () => {
  it("starts with the ${words}", async () => {
    await open();

    expect(
      screen.getByRole("dialog", { name: ${JSON.stringify(`Edit ${words}`)} }),
    ).toBeDefined();
${lines(fields, (field) => `    ${expectValue(field)}`)}
  });

  it("closes and sends nothing without changes", async () => {
    const { user, update } = await open();

    await user.click(save());

    await closed();
    expect(update).not.toHaveBeenCalled();
  });
${
  changed
    ? `
  it("sends only what changed", async () => {
    const { user, update } = await open();

    ${fill(changed, "b")}
    await user.click(save());

    await closed();
    expect(update.mock.calls).toStrictEqual([
      [{ id: "1", ${changed.name}: ${sent(changed, "b")} }],
    ]);
  });

  it("disables the button while it saves", async () => {
    const { user } = await open(vi.fn(() => new Promise<never>(() => {})));

    ${fill(changed, "b")}
    await user.click(save());

    await waitFor(() => expect(save()).toHaveProperty("disabled", true));
  });

  it("shows the error in the open dialog, and forgets it when opened again", async () => {
    const error = new ProblemDetailsError({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "server text",
      code: "${constant}_NOT_FOUND",
    });
    const { user, trigger } = await open(vi.fn().mockRejectedValue(error));

    ${fill(changed, "b")}
    await user.click(save());

    expect((await screen.findByRole("alert")).textContent).toBe(
      ${JSON.stringify(`This ${words} no longer exists.`)},
    );

    await user.keyboard("{Escape}");
    await closed();
    await user.click(trigger);

    expect(screen.queryByRole("alert")).toBeNull();
  });
`
    : ""
}});
`;
  return dialog(
    context,
    "update",
    body,
    `${stored}${controlHelpers(tests)}${tests}`,
    `export default {
  component: ${component},
  parameters: { dependencies: fake${E}Client() },
} satisfies Meta<typeof ${component}>;

export function Default() {
  return (
    <${component}
      ${prop}={{
        id: "1",
${record(fields)}
      }}
    />
  );
}
`,
  );
}

/** The text that names a record in the code of a dialog. */
function naming({ name, prop }: IWebContext): string {
  if (name === undefined) return `${prop}.id`;
  const value = `${prop}.${name.name}`;
  return name.optional ? `${value} || ${prop}.id` : value;
}

function deleteDialog(context: IWebContext): IBody[] {
  const { entity, prop, name, textKey } = context;
  const { pascal: E, words, constant } = entity;
  const component = `${E}DeleteDialog`;
  const label = name ? String(name.a) : "1";
  const named = name
    ? `{
    readonly id: string;
    readonly ${name.name}: ${name.ts}${when(name.optional, " | null")};
  }`
    : "{ readonly id: string }";
  const body = `export interface I${component}Props {
  readonly ${prop}: ${named};
}

// Its state goes away when the dialog closes, and with it the error.
function ${E}DeleteConfirmation({
  ${prop},
  onDeleted,
}: I${component}Props & { onDeleted: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending, error } = use${E}Delete();

  return (
    <>
      <AlertDialogTitle>{t("${textKey("Delete.title")}")}</AlertDialogTitle>
      <AlertDialogDescription className="wrap-anywhere">
        {t("${textKey("Delete.description")}", {
          name: ${naming(context)},
        })}
      </AlertDialogDescription>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {translateError(t, error)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <AlertDialogClose
          render={<Button variant="outline" disabled={isPending} />}
        >
          {t("${textKey("Delete.cancel")}")}
        </AlertDialogClose>
        <Button
          variant="destructive"
          disabled={isPending}
          onClick={() => mutate({ id: ${prop}.id }, { onSuccess: onDeleted })}
        >
          {t("${textKey("Delete.submit")}")}
        </Button>
      </div>
    </>
  );
}

export function ${component}({ ${prop} }: I${component}Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={t("${textKey(`Delete.open${E}`)}", {
              name: ${naming(context)},
            })}
          />
        }
      >
        {t("${textKey("Delete.open")}")}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <${E}DeleteConfirmation ${prop}={${prop}} onDeleted={() => setOpen(false)} />
      </AlertDialogContent>
    </AlertDialog>
  );
}
`;
  const value = `{ id: "1"${name ? `, ${name.name}: ${literal(name.a)}` : ""} }`;
  const tests = `async function open(remove = vi.fn().mockResolvedValue({ id: "1" })) {
  const user = userEvent.setup();
  render(
    <TestProviders dependencies={fake${E}Client({ remove })}>
      <${component} ${prop}={${value}} />
    </TestProviders>,
  );
  const trigger = screen.getByRole("button", { name: ${JSON.stringify(`Delete ${label}`)} });
  await user.click(trigger);
  return { user, remove, trigger };
}

const button = (name: string) => screen.getByRole("button", { name });
const closed = () =>
  waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());

describe("${component}", () => {
  it("asks for confirmation and names the ${words}", async () => {
    const { user, remove } = await open();

    const dialog = screen.getByRole("alertdialog", {
      name: ${JSON.stringify(`Delete ${words}`)},
    });
    expect(dialog.textContent).toContain(${JSON.stringify(`“${label}”`)});
    await user.click(button("Cancel"));

    await closed();
    expect(remove).not.toHaveBeenCalled();
  });

  it("deletes the ${words} and closes", async () => {
    const { user, remove } = await open();

    await user.click(button("Delete"));

    await closed();
    expect(remove.mock.calls).toStrictEqual([[{ id: "1" }]]);
  });

  it("disables the buttons while it deletes", async () => {
    const { user } = await open(vi.fn(() => new Promise<never>(() => {})));

    await user.click(button("Delete"));

    await waitFor(() =>
      expect(button("Delete")).toHaveProperty("disabled", true),
    );
    expect(button("Cancel")).toHaveProperty("disabled", true);
  });

  it("shows the error in the open dialog, and forgets it when opened again", async () => {
    const error = new ProblemDetailsError({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "server text",
      code: "${constant}_NOT_FOUND",
    });
    const { user, trigger } = await open(vi.fn().mockRejectedValue(error));

    await user.click(button("Delete"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      ${JSON.stringify(`This ${words} no longer exists.`)},
    );
    expect(screen.getByRole("alertdialog")).toBeDefined();

    await user.click(button("Cancel"));
    await closed();
    await user.click(trigger);

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
`;
  return dialog(
    context,
    "delete",
    body,
    tests,
    stories(component, `fake${E}Client`, `<${component} ${prop}={${value}} />`),
  );
}

export function dialogFiles(context: IWebContext): IBody[] {
  return [
    ...(context.has("create") ? createDialog(context) : []),
    ...(context.has("update") ? updateDialog(context) : []),
    ...(context.has("delete") ? deleteDialog(context) : []),
  ];
}
