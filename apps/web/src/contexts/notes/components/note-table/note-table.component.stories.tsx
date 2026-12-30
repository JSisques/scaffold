import { toPageViewModel } from "@jsisques/ddd-kit/presentation";
import type { Meta } from "@storybook/react-vite";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { NoteTable } from "./note-table.component";

export default {
  component: NoteTable,
  parameters: { dependencies: fakeNoteClients({}) },
} satisfies Meta<typeof NoteTable>;

export function Default() {
  const note = {
    id: "1",
    title: "Hello",
    content: "First note",
    createdAt: "2026-01-02T03:04:05.000Z",
  };
  const list = {
    requestedCriteria: { filters: [], sorts: [], pagination: null } as never,
    setSorts: () => {},
    setPage: () => {},
  };
  const query = {
    data: toPageViewModel({ items: [note], total: 1, page: 1, pageSize: 20 }),
    error: null,
    isFetching: false,
    isPlaceholderData: false,
    refetch: () => {},
  };

  return <NoteTable list={list} query={query} />;
}
