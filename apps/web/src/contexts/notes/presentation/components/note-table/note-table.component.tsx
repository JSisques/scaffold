import type { IListState } from "@jsisques/react-kit/list-state";
import { SortableHead } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

export interface INoteTableProps {
  readonly notes: readonly NoteViewModel[];
  readonly list: Pick<IListState, "requestedCriteria" | "setSorts">;
}

export function NoteTable({ notes, list }: INoteTableProps) {
  const { t, i18n } = useTranslation();

  return (
    <table className="w-full text-sm">
      <thead className="border-b">
        <tr>
          <SortableHead field="title" list={list}>
            {t("noteList.columns.title")}
          </SortableHead>
          <SortableHead field="createdAt" list={list}>
            {t("noteList.columns.createdAt")}
          </SortableHead>
        </tr>
      </thead>
      <tbody>
        {notes.map((note) => (
          <tr key={note.id} className="border-b">
            <td className="px-2 py-2 break-all">{note.title}</td>
            <td className="px-2 py-2">
              {note.createdAt.toLocaleDateString(i18n.resolvedLanguage)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
