import { useTextFilter } from "@jsisques/react-kit/list-state";
import { Field, Input, Pagination } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import { NoteCreateDialog } from "@/contexts/notes/components/note-create-dialog/note-create-dialog.component";
import { NoteTable } from "@/contexts/notes/components/note-table/note-table.component";
import { useNoteList } from "@/contexts/notes/hooks/use-note-list/use-note-list.hook";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";

export function NoteListScreen() {
  const { t } = useTranslation();
  const { list, query } = useNoteList();
  const [title, setTitle] = useTextFilter(list, "title");
  const { data } = query;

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
      {query.isPending ? (
        <p role="status" className="text-muted-foreground">
          {t("notes.noteList.loading")}
        </p>
      ) : query.isError ? (
        <ErrorMessage
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.items.length === 0 ? (
        <p className="text-muted-foreground">{t("notes.noteList.empty")}</p>
      ) : (
        <NoteTable notes={query.data.items} list={list} />
      )}
      {/* Also without rows: a page after the last one needs the way back. */}
      {data && data.total > 0 && (
        <Pagination
          page={data}
          list={list}
          labels={{
            nav: t("notes.noteList.pages.name"),
            previous: t("notes.noteList.pages.previous"),
            next: t("notes.noteList.pages.next"),
            status: (page, total) =>
              t("notes.noteList.pages.status", { page, total }),
          }}
        />
      )}
    </div>
  );
}
