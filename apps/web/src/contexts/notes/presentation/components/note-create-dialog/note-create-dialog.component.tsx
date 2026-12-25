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
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { useNoteCreate } from "@/contexts/notes/presentation/hooks/use-note-create/use-note-create.hook";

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
    message: t("noteCreate.maxLength", { max }),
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
      <Field label={t("noteCreate.fields.title")} error={errors.title?.message}>
        <Input
          {...form.register("title", {
            required: t("noteCreate.titleRequired"),
            maxLength: maxLength(NoteTitleValueObject.MAX_LENGTH),
          })}
        />
      </Field>
      <Field
        label={t("noteCreate.fields.content")}
        error={errors.content?.message}
      >
        {/* ui-kit has no textarea: its `Input` renders one, with the same look. */}
        <Input
          render={<textarea rows={5} />}
          className="h-auto py-2"
          {...form.register("content", {
            maxLength: maxLength(NoteContentValueObject.MAX_LENGTH),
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
        {t("noteCreate.submit")}
      </Button>
    </form>
  );
}

export function NoteCreateDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>{t("noteCreate.open")}</DialogTrigger>
      <DialogContent closeLabel={t("noteCreate.close")}>
        <DialogTitle>{t("noteCreate.open")}</DialogTitle>
        <NoteCreateForm onCreated={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
