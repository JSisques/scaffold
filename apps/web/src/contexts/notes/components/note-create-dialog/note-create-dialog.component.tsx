import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@jsisques/ui-kit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NoteForm } from "@/contexts/notes/components/note-form/note-form.component";
import { useNoteCreate } from "@/contexts/notes/hooks/use-note-create/use-note-create.hook";

function NoteCreateForm({ onCreated }: { onCreated: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useNoteCreate();

  return (
    <NoteForm
      defaultValues={{ title: "", content: "" }}
      submitLabel={t("notes.noteCreate.submit")}
      isPending={isPending}
      onSubmit={({ values, onError }) =>
        mutate(values, { onSuccess: onCreated, onError })
      }
    />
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
