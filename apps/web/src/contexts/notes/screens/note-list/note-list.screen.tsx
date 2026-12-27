import { useTextFilter } from "@jsisques/react-kit/list-state";
import { Field, Input } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import { NoteCreateDialog } from "@/contexts/notes/components/note-create-dialog/note-create-dialog.component";
import { NoteTable } from "@/contexts/notes/components/note-table/note-table.component";
import { useNoteList } from "@/contexts/notes/hooks/use-note-list/use-note-list.hook";

export function NoteListScreen() {
  const { t } = useTranslation();
  const { list, query } = useNoteList();
  const [title, setTitle] = useTextFilter(list, "title");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t("notes.noteList.title")}</h1>
        <NoteCreateDialog />
      </div>
      <Field label={t("notes.noteList.filter")}>
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <NoteTable list={list} query={query} />
    </div>
  );
}
