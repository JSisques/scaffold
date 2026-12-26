import { setServerErrors } from "@jsisques/react-kit/forms";
import { translateError, translateIssues } from "@jsisques/react-kit/i18n";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  Field,
  Input,
} from "@jsisques/ui-kit";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNoteCreate } from "@/contexts/notes/hooks/use-note-create/use-note-create.hook";

// The api has the same limits, and it is the one that decides.
const TITLE_MAX_LENGTH = 120;
const CONTENT_MAX_LENGTH = 10_000;

interface INoteFormValues {
  title: string;
  content: string;
}

function NoteCreateForm({ onCreated }: { onCreated: () => void }) {
  const { t } = useTranslation();
  const form = useForm<INoteFormValues>({
    defaultValues: { title: "", content: "" },
  });
  const { errors } = form.formState;
  const { mutate, isPending } = useNoteCreate();
  const maxLength = (max: number) => ({
    value: max,
    message: t("notes.noteCreate.maxLength", { max }),
  });

  const submit = form.handleSubmit((values) =>
    mutate(values, {
      onSuccess: onCreated,
      onError: (error) => {
        // Without a field to show it on, the error goes to the form.
        if (!setServerErrors(form, translateIssues(t, error))) {
          form.setError("root.server", { message: translateError(t, error) });
        }
      },
    }),
  );

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field
        label={t("notes.noteCreate.fields.title")}
        error={errors.title?.message}
      >
        <Input
          {...form.register("title", {
            required: t("notes.noteCreate.titleRequired"),
            maxLength: maxLength(TITLE_MAX_LENGTH),
          })}
        />
      </Field>
      <Field
        label={t("notes.noteCreate.fields.content")}
        error={errors.content?.message}
      >
        {/* ui-kit has no textarea: its `Input` renders one, with the same look. */}
        <Input
          render={<textarea rows={5} />}
          className="h-auto py-2"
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
        {t("notes.noteCreate.submit")}
      </Button>
    </form>
  );
}

export function NoteCreateDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        {t("notes.noteCreate.open")}
      </DialogTrigger>
      <DialogContent closeLabel={t("notes.noteCreate.close")}>
        <DialogTitle>{t("notes.noteCreate.open")}</DialogTitle>
        <NoteCreateForm onCreated={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
