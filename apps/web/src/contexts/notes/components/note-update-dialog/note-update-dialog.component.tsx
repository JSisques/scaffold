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
import { useNoteUpdate } from "@/contexts/notes/hooks/use-note-update/use-note-update.hook";

export interface INoteUpdateDialogProps {
  readonly note: {
    readonly id: string;
    readonly title: string;
    readonly content: string;
  };
}

function NoteUpdateForm({
  note: { id, title, content },
  onDone,
}: INoteUpdateDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useNoteUpdate();

  return (
    <NoteForm
      defaultValues={{ title, content }}
      submitLabel={t("notes.noteUpdate.submit")}
      isPending={isPending}
      onSubmit={({ changes, onError }) => {
        if (Object.keys(changes).length === 0) {
          onDone();
          return;
        }
        mutate({ id, ...changes }, { onSuccess: onDone, onError });
      }}
    />
  );
}

export function NoteUpdateDialog({ note }: INoteUpdateDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={t("notes.noteUpdate.openNote", { title: note.title })}
          />
        }
      >
        {t("notes.noteUpdate.open")}
      </DialogTrigger>
      <DialogContent closeLabel={t("notes.noteUpdate.close")}>
        <DialogTitle>{t("notes.noteUpdate.title")}</DialogTitle>
        <NoteUpdateForm note={note} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
