import type { IListState } from "@jsisques/react-kit/list-state";
import { SortableHead } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";

export interface INoteTableRow {
  readonly id: string;
  readonly title: string;
  /** The date as the api writes it. */
  readonly createdAt: string;
}

export interface INoteTableProps {
  readonly notes: readonly INoteTableRow[];
  readonly list: Pick<IListState, "requestedCriteria" | "setSorts">;
}

export function NoteTable({ notes, list }: INoteTableProps) {
  const { t, i18n } = useTranslation();

  return (
    <table className="w-full text-sm">
      <thead className="border-b">
        <tr>
          <SortableHead field="title" list={list}>
            {t("notes.noteList.columns.title")}
          </SortableHead>
          <SortableHead field="createdAt" list={list}>
            {t("notes.noteList.columns.createdAt")}
          </SortableHead>
        </tr>
      </thead>
      <tbody>
        {notes.map((note) => (
          <tr key={note.id} className="border-b">
            <td className="px-2 py-2 break-all">{note.title}</td>
            <td className="px-2 py-2">
              {new Date(note.createdAt).toLocaleDateString(
                i18n.resolvedLanguage,
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
