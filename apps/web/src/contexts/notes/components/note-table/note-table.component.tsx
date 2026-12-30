import { translateError } from "@jsisques/react-kit/i18n";
import { DataTable, Empty, type IDataTableProps } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import { NoteDeleteDialog } from "@/contexts/notes/components/note-delete-dialog/note-delete-dialog.component";
import { NoteUpdateDialog } from "@/contexts/notes/components/note-update-dialog/note-update-dialog.component";

export interface INoteTableRow {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  /** The date as the api writes it. */
  readonly createdAt: string;
}

export type INoteTableProps = Pick<
  IDataTableProps<INoteTableRow>,
  "list" | "query"
>;

export function NoteTable({ list, query }: INoteTableProps) {
  const { t, i18n } = useTranslation();

  return (
    <DataTable
      list={list}
      query={query}
      rowKey={(note) => note.id}
      columns={[
        {
          id: "title",
          header: t("notes.noteList.columns.title"),
          sortField: "title",
          cell: (note) => <span className="break-all">{note.title}</span>,
        },
        {
          id: "createdAt",
          header: t("notes.noteList.columns.createdAt"),
          sortField: "createdAt",
          cell: (note) =>
            new Date(note.createdAt).toLocaleDateString(i18n.resolvedLanguage),
        },
        {
          id: "actions",
          header: t("notes.noteList.columns.actions"),
          cell: (note) => (
            <div className="flex gap-2">
              <NoteUpdateDialog note={note} />
              <NoteDeleteDialog note={note} />
            </div>
          ),
        },
      ]}
      empty={<Empty title={t("notes.noteList.empty")} />}
      labels={{
        table: t("notes.noteList.table"),
        loading: t("notes.noteList.loading"),
        updating: t("notes.noteList.updating"),
        error: translateError(t, query.error),
        retry: t("errorMessage.retry"),
        nav: t("notes.noteList.pages.name"),
        previous: t("notes.noteList.pages.previous"),
        next: t("notes.noteList.pages.next"),
        status: (page, total) =>
          t("notes.noteList.pages.status", { page, total }),
      }}
    />
  );
}
