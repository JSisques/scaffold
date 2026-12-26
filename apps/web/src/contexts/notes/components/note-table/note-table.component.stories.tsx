import type { Meta } from "@storybook/react-vite";
import { NoteTable } from "./note-table.component";

export default { component: NoteTable } satisfies Meta<typeof NoteTable>;

export function Default() {
  const note = {
    id: "1",
    title: "Hello",
    createdAt: "2026-01-02T03:04:05.000Z",
  };
  const list = {
    requestedCriteria: { filters: [], sorts: [], pagination: null } as never,
    setSorts: () => {},
  };

  return <NoteTable notes={[note]} list={list} />;
}
