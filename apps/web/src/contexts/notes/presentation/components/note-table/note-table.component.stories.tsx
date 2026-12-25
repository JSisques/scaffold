import type { Meta } from "@storybook/react-vite";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteTable } from "./note-table.component";

export default { component: NoteTable } satisfies Meta<typeof NoteTable>;

export function Default() {
  const note = new NoteViewModel({
    id: "1",
    title: "Hello",
    content: "First note",
    createdAt: new Date("2026-01-02T03:04:05.000Z"),
    version: 1,
  });
  const list = {
    requestedCriteria: { filters: [], sorts: [], pagination: null } as never,
    setSorts: () => {},
  };

  return <NoteTable notes={[note]} list={list} />;
}
