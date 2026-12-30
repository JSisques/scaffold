import { setServerErrors } from "@jsisques/react-kit/forms";
import { translateError, translateIssues } from "@jsisques/react-kit/i18n";
import { Button, Field, Input, Textarea } from "@jsisques/ui-kit";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

// The api has the same limits, and it is the one that decides.
const TITLE_MAX_LENGTH = 120;
const CONTENT_MAX_LENGTH = 10_000;

export interface INoteFormValues {
  title: string;
  content: string;
}

export interface INoteFormSubmission {
  readonly values: INoteFormValues;
  /** Only the values that the user changed. */
  readonly changes: Partial<INoteFormValues>;
  /** Shows the error of the request in the form. */
  readonly onError: (error: unknown) => void;
}

export interface INoteFormProps {
  readonly defaultValues: INoteFormValues;
  readonly submitLabel: string;
  readonly isPending: boolean;
  readonly onSubmit: (submission: INoteFormSubmission) => void;
}

export function NoteForm({
  defaultValues,
  submitLabel,
  isPending,
  onSubmit,
}: INoteFormProps) {
  const { t } = useTranslation();
  const form = useForm<INoteFormValues>({ defaultValues });
  const { errors, dirtyFields } = form.formState;
  const maxLength = (max: number) => ({
    value: max,
    message: t("notes.noteForm.maxLength", { max }),
  });
  const onError = (error: unknown) => {
    // Without a field to show it on, the error goes to the form.
    if (!setServerErrors(form, translateIssues(t, error))) {
      form.setError("root.server", { message: translateError(t, error) });
    }
  };

  const submit = form.handleSubmit((values) =>
    onSubmit({
      values,
      changes: {
        ...(dirtyFields.title && { title: values.title }),
        ...(dirtyFields.content && { content: values.content }),
      },
      onError,
    }),
  );

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field
        label={t("notes.noteForm.fields.title")}
        error={errors.title?.message}
      >
        <Input
          {...form.register("title", {
            required: t("notes.noteForm.titleRequired"),
            maxLength: maxLength(TITLE_MAX_LENGTH),
          })}
        />
      </Field>
      <Field
        label={t("notes.noteForm.fields.content")}
        error={errors.content?.message}
      >
        <Textarea
          rows={5}
          {...form.register("content", {
            maxLength: maxLength(CONTENT_MAX_LENGTH),
          })}
        />
      </Field>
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
