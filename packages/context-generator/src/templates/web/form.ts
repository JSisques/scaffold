/** The form of a new record and of an existing one. */
import type { IBody } from "../../output/imports.ts";
import { file, lines, when } from "../api/context.ts";
import { literal } from "../api/samples.ts";
import {
  changeable,
  controlHelpers,
  dataType,
  fill,
  record,
  sent,
  type IWebContext,
  type IWebField,
} from "./context.ts";

const isNumber = (field: IWebField) => field.control === "number";
const hasLength = (field: IWebField) => field.type === "string";

/** A field that the form asks for. A checkbox always has a value. */
const isRequired = (field: IWebField) =>
  !field.optional && field.control !== "checkbox";

/** A control that may hold what it cannot give. */
const isUnreadable = ({ control }: IWebField) =>
  control === "number" || control === "datetime";

interface ILimit {
  name: string;
  value: number;
}

/** The limits of a field that the form checks, with their names. */
function limits(field: IWebField): { min?: ILimit; max?: ILimit } {
  const { constant, min, max, optional } = field;
  const suffix = hasLength(field) ? "_LENGTH" : "";
  // `required` already asks for one character, and an empty one is no value.
  const least =
    hasLength(field) && min !== undefined && min < (optional ? 1 : 2)
      ? undefined
      : min;
  return {
    ...(least !== undefined && {
      min: { name: `${constant}_MIN${suffix}`, value: least },
    }),
    ...(max !== undefined && {
      max: { name: `${constant}_MAX${suffix}`, value: max },
    }),
  };
}

/** The rules of `register` of a field. */
function rules(context: IWebContext, field: IWebField): string[] {
  const { min, max } = limits(field);
  const [least, most] = hasLength(field)
    ? ["minLength", "maxLength"]
    : ["min", "max"];
  return [
    ...(isRequired(field)
      ? [`required: t("${context.textKey("Form.required")}")`]
      : []),
    ...(min ? [`${least}: ${least}(${min.name})`] : []),
    ...(max ? [`${most}: ${most}(${max.name})`] : []),
    ...(field.type === "integer" ? ["validate: whole"] : []),
  ];
}

/** The texts of the form that the code reads. */
export function formTexts({ fields }: IWebContext): string[] {
  const all = fields.map((field) => ({ field, ...limits(field) }));
  return [
    ...(fields.some(isRequired) ? ["required"] : []),
    ...(all.some(({ field, min }) => min && hasLength(field))
      ? ["minLength"]
      : []),
    ...(all.some(({ field, max }) => max && hasLength(field))
      ? ["maxLength"]
      : []),
    ...(all.some(({ field, min }) => min && isNumber(field)) ? ["min"] : []),
    ...(all.some(({ field, max }) => max && isNumber(field)) ? ["max"] : []),
    ...(fields.some(({ type }) => type === "integer") ? ["integer"] : []),
    ...(fields.some(({ control }) => control === "select")
      ? ["yes", "no", "notSet"]
      : []),
    ...(fields.some(isUnreadable) ? ["unreadable"] : []),
  ];
}

/** The initial value of a control, from a record or empty. */
function toControl(field: IWebField, from: boolean): string {
  const source = `data?.${field.name}`;
  if (field.control === "checkbox")
    return from ? `${source} ?? false` : "false";
  if (!from) return '""';
  switch (field.control) {
    case "number":
    case "select":
      return `String(${source} ?? "")`;
    case "datetime":
      return `${source} ? toLocalDateTime(data.${field.name}) : ""`;
    default:
      return `${source} ?? ""`;
  }
}

/** A value of the api from the one of its control. */
function toData(field: IWebField): string {
  const source = `controls.${field.name}`;
  const value = {
    text: source,
    textarea: source,
    number: `Number(${source})`,
    checkbox: source,
    select: `${source} === "true"`,
    datetime: `new Date(${source}).toISOString()`,
  }[field.control];
  return field.optional ? `${source} === "" ? null : ${value}` : value;
}

function control(context: IWebContext, field: IWebField): string {
  const list = rules(context, field);
  const options =
    list.length === 0
      ? ""
      : `, {
${lines(list, (rule) => `            ${rule},`)}
          }`;
  const register = `{...form.register("${field.name}"${options})}`;
  const { min, max } = limits(field);
  switch (field.control) {
    case "text":
      return `<Input ${register} />`;
    case "textarea":
      return `<Textarea rows={5} ${register} />`;
    case "number":
      return `<Input
          type="number"
          step=${field.type === "integer" ? "{1}" : '"any"'}
${when(min, `          min={${min?.name}}\n`)}${when(max, `          max={${max?.name}}\n`)}          ${register}
        />`;
    case "datetime":
      return `<Input type="datetime-local" ${register} />`;
    case "checkbox":
      return `<Checkbox ${register} />`;
    case "select":
      return `<Select ${register}>
          <option value="">{t("${context.textKey("Form.notSet")}")}</option>
          <option value="true">{t("${context.textKey("Form.yes")}")}</option>
          <option value="false">{t("${context.textKey("Form.no")}")}</option>
        </Select>`;
  }
}

/** The messages of the limits, only the ones that a field has. */
function helpers(context: IWebContext): string {
  const texts = formTexts(context);
  const bound = (name: string, limit: "min" | "max") =>
    `  const ${name} = (${limit}: number) => ({
    value: ${limit},
    message: t("${context.textKey(`Form.${name}`)}", { ${limit} }),
  });
`;
  return [
    ...(texts.includes("minLength") ? [bound("minLength", "min")] : []),
    ...(texts.includes("maxLength") ? [bound("maxLength", "max")] : []),
    ...(texts.includes("min") ? [bound("min", "min")] : []),
    ...(texts.includes("max") ? [bound("max", "max")] : []),
    ...(texts.includes("integer")
      ? [
          `  const whole = (value: string) =>
    value === "" ||
    Number.isInteger(Number(value)) ||
    t("${context.textKey("Form.integer")}");
`,
        ]
      : []),
  ].join("");
}

function component(context: IWebContext): string {
  const { entity, fields, has, textKey } = context;
  const E = entity.pascal;
  const create = has("create");
  const update = has("update");
  const unreadable = fields.some(isUnreadable);
  const constants = fields.flatMap((field) => Object.values(limits(field)));
  return `${when(constants.length > 0, "// The api has the same limits, and it is the one that decides.\n")}${lines(constants, ({ name, value }) => `const ${name} = ${value};`)}

/** The values of ${context.one} as the api takes them, with a date in ISO 8601. */
export interface I${E}Data {
${lines(fields, (field) => `  ${field.name}: ${dataType(field)};`)}
}

/** The same as the controls hold them: an empty text is no value. */
interface I${E}Controls {
${lines(fields, (field) => `  ${field.name}: ${field.control === "checkbox" ? "boolean" : "string"};`)}
}

${
  update
    ? `const toControls = (data?: I${E}Data): I${E}Controls => ({
${lines(fields, (field) => `  ${field.name}: ${toControl(field, true)},`)}
});`
    : `const EMPTY: I${E}Controls = {
${lines(fields, (field) => `  ${field.name}: ${toControl(field, false)},`)}
};`
}

const toData = (controls: I${E}Controls): I${E}Data => ({
${lines(fields, (field) => `  ${field.name}: ${toData(field)},`)}
});

export interface I${E}FormSubmission {
${when(create, `  readonly values: I${E}Data;\n`)}${when(update, `  /** Only the values that the user changed. */\n  readonly changes: Partial<I${E}Data>;\n`)}  /** Shows the error of the request in the form. */
  readonly onError: (error: unknown) => void;
}

export interface I${E}FormProps {
${when(update, `${when(create, "  /** Without it, the form starts empty. */\n")}  readonly defaultValues${create ? "?" : ""}: I${E}Data;\n`)}  readonly submitLabel: string;
  readonly isPending: boolean;
  readonly onSubmit: (submission: I${E}FormSubmission) => void;
}

export function ${E}Form({
${when(update, "  defaultValues,\n")}  submitLabel,
  isPending,
  onSubmit,
}: I${E}FormProps) {
  const { t } = useTranslation();
  const form = useForm<I${E}Controls>({
    defaultValues: ${update ? "toControls(defaultValues)" : "EMPTY"},
  });
  const { errors${when(update, ", dirtyFields")} } = form.formState;
${helpers(context)}  const onError = (error: unknown) => {
    // Without a field to show it on, the error goes to the form.
    if (!setServerErrors(form, translateIssues(t, error))) {
      form.setError("root.server", { message: translateError(t, error) });
    }
  };

  const submit = form.handleSubmit((controls) => {
    const values = toData(controls);
    onSubmit({
${when(create, "      values,\n")}${when(
    update,
    `      changes: {
${lines(
  fields,
  ({ name }) =>
    `        ...(dirtyFields.${name} && { ${name}: values.${name} }),`,
)}
      },
`,
  )}      onError,
    });
  });
${when(
  unreadable,
  `
  // A control that cannot read what was written gives no text, which would
  // clear the value without a word.
  const send = (event: FormEvent<HTMLFormElement>) => {
    const unread = [...event.currentTarget.querySelectorAll("input")].filter(
      ({ validity }) => validity.badInput,
    );
    if (unread.length === 0) {
      void submit(event);
      return;
    }
    event.preventDefault();
    for (const { name } of unread) {
      form.setError(name as keyof I${E}Controls, {
        message: t("${textKey("Form.unreadable")}"),
      });
    }
  };
`,
)}
  return (
    <form
      noValidate
      onSubmit={${unreadable ? "send" : "submit"}}
      className="flex flex-col gap-4"
    >
${lines(
  fields,
  (field) => `      <Field
        label={t("${textKey(`Form.fields.${field.name}`)}")}
        error={errors.${field.name}?.message}
${when(field.control === "checkbox", '        orientation="horizontal"\n')}      >
        ${control(context, field)}
      </Field>`,
)}
      {errors.root?.server && (
        <p
          role="alert"
          className="text-sm whitespace-pre-line text-destructive"
        >
          {errors.root.server.message}
        </p>
      )}
      <Button type="submit" disabled={isPending} className="self-end">
        {submitLabel}
      </Button>
    </form>
  );
}
`;
}

/** Values that a limit refuses, with the message of each one. */
function refused(field: IWebField): [string, string][] {
  const { min, max } = limits(field);
  const cases: [string, string][] = [];
  if (hasLength(field)) {
    if (min && min.value > 1) {
      cases.push([
        literal("a".repeat(min.value - 1)),
        `At least ${min.value} characters`,
      ]);
    }
    if (max && max.value < 100_000) {
      cases.push([
        literal("a".repeat(max.value + 1)),
        `At most ${max.value} characters`,
      ]);
    }
    return cases;
  }
  if (min && min.value - 1 < min.value) {
    cases.push([literal(String(min.value - 1)), `At least ${min.value}`]);
  }
  if (max && max.value + 1 > max.value) {
    cases.push([literal(String(max.value + 1)), `At most ${max.value}`]);
  }
  if (field.type === "integer" && (!min || !max || min.value < max.value)) {
    const half = min ? min.value + 0.5 : max ? max.value - 0.5 : 1.5;
    cases.push([literal(String(half)), "Write a whole number"]);
  }
  return cases;
}

const alerts = `screen.getAllByRole("alert").map((alert) => alert.textContent)`;

function spec(context: IWebContext): string {
  const { entity, fields, has } = context;
  const E = entity.pascal;
  const create = has("create");
  const update = has("update");
  const required = fields.filter(isRequired);
  const optional = fields.filter(({ optional }) => optional);
  const unread = fields.find(isUnreadable);
  const changed = changeable(fields);
  const cases = fields.flatMap((field) =>
    refused(field).map(
      ([value, message]) =>
        `    [${JSON.stringify(field.label)}, ${value}, ${JSON.stringify(message)}],`,
    ),
  );
  const emptied = (list: IWebField[]) =>
    lines(list, ({ label }) => `    write(${JSON.stringify(label)}, "");`);
  // A form that can also create starts empty, unless it gets a record.
  const render = (from = false) =>
    `    const { onSubmit, send } = renderForm(${from && create && update ? "stored" : ""});`;
  const tests = [
    ...(create
      ? [
          `  it("gives the values as the api takes them", async () => {
${render()}

${lines(fields, (field) => `    ${fill(field, "a")}`)}
    await send();

    expect(onSubmit.mock.calls[0]![0].values).toStrictEqual({
${record(fields, (field) => sent(field, "a"))}
    });
  });`,
        ]
      : []),
    ...(create && optional.length > 0
      ? [
          `  it("sends null for an empty optional field", async () => {
${render()}

${lines(
  required.concat(
    fields.filter((field) => !field.optional && field.control === "checkbox"),
  ),
  (field) => `    ${fill(field, "a")}`,
)}
    await send();

    expect(onSubmit.mock.calls[0]![0].values).toMatchObject({
${record(optional, () => "null")}
    });
  });`,
        ]
      : []),
    ...(update && changed
      ? [
          `  it("gives apart only the values that changed", async () => {
${render(true)}

    ${fill(changed, "b")}
    await send();

    expect(onSubmit.mock.calls[0]![0].changes).toStrictEqual({
      ${changed.name}: ${sent(changed, "b")},
    });
  });`,
        ]
      : []),
    ...(update && optional.length > 0
      ? [
          `  it("clears an optional field with null", async () => {
${render(true)}

${emptied(optional)}
    await send();

    expect(onSubmit.mock.calls[0]![0].changes).toStrictEqual({
${record(optional, () => "null")}
    });
  });`,
        ]
      : []),
    ...(required.length > 0
      ? [
          `  it("requires the fields that are not optional", async () => {
${render()}

${when(!create, `${emptied(required)}\n`)}    await send();

    expect(${alerts}).toEqual([
${lines(required, () => '      "This field is required",')}
    ]);
    expect(onSubmit).not.toHaveBeenCalled();
  });`,
        ]
      : []),
    ...(cases.length > 0
      ? [
          `  it.each([
${cases.join("\n")}
  ])("refuses in %s a value out of its limits", async (label, value, message) => {
${render()}

    write(label, value);
    await send();

    expect(${alerts}).toContain(message);
    expect(onSubmit).not.toHaveBeenCalled();
  });`,
        ]
      : []),
    ...(unread
      ? [
          `  // jsdom reads everything, so the control says that it cannot.
  it("refuses what a control cannot read, and clears nothing", async () => {
${render(true)}

    Object.defineProperty(control(${JSON.stringify(unread.label)}), "validity", {
      value: { badInput: true },
    });
    await send();

    expect(screen.getByRole("alert").textContent).toBe(
      "This value is not complete or not valid",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });`,
        ]
      : []),
  ];
  const body = `function renderForm(${create && update ? `defaultValues?: I${E}Data` : ""}) {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(
    <${E}Form
${when(update, `      defaultValues={${create ? "defaultValues" : "stored"}}\n`)}      submitLabel="Send"
      isPending={false}
      onSubmit={onSubmit}
    />,
  );
  const send = () => user.click(screen.getByRole("button", { name: "Send" }));
  return { onSubmit, send };
}

describe("${E}Form", () => {
${tests.join("\n\n")}
});
`;
  return `${when(
    update && /\bstored\b/.test(body),
    `const stored = {
${record(fields)}
};

`,
  )}${controlHelpers(body)}${body}`;
}

export function formFiles(context: IWebContext): IBody[] {
  const { web, entity, fields, has } = context;
  if (!has("create") && !has("update")) return [];
  const name = `${entity.kebab}-form`;
  const path = `${web}/components/${name}/${name}.component`;
  return [
    file(`${path}.tsx`, component(context), ["FormEvent"]),
    file(`${path}.spec.tsx`, spec(context)),
    file(
      `${path}.stories.tsx`,
      `export default { component: ${entity.pascal}Form } satisfies Meta<typeof ${entity.pascal}Form>;

export function Default() {
  return (
    <${entity.pascal}Form
${when(
  has("update"),
  `      defaultValues={{
${record(fields)}
      }}
`,
)}      submitLabel="${has("update") ? "Save" : "Create"}"
      isPending={false}
      onSubmit={() => {}}
    />
  );
}
`,
    ),
  ];
}
