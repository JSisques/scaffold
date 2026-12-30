import { translateError } from "@jsisques/react-kit/i18n";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
} from "@jsisques/ui-kit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNoteDelete } from "@/contexts/notes/hooks/use-note-delete/use-note-delete.hook";

export interface INoteDeleteDialogProps {
  readonly note: { readonly id: string; readonly title: string };
}

// Its state goes away when the dialog closes, and with it the error.
function NoteDeleteConfirmation({
  note: { id, title },
  onDeleted,
}: INoteDeleteDialogProps & { onDeleted: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending, error } = useNoteDelete();

  return (
    <>
      <AlertDialogTitle>{t("notes.noteDelete.title")}</AlertDialogTitle>
      <AlertDialogDescription className="wrap-anywhere">
        {t("notes.noteDelete.description", { title })}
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
          {t("notes.noteDelete.cancel")}
        </AlertDialogClose>
        <Button
          variant="destructive"
          disabled={isPending}
          onClick={() => mutate({ id }, { onSuccess: onDeleted })}
        >
          {t("notes.noteDelete.submit")}
        </Button>
      </div>
    </>
  );
}

export function NoteDeleteDialog({ note }: INoteDeleteDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={t("notes.noteDelete.openNote", { title: note.title })}
          />
        }
      >
        {t("notes.noteDelete.open")}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <NoteDeleteConfirmation note={note} onDeleted={() => setOpen(false)} />
      </AlertDialogContent>
    </AlertDialog>
  );
}
