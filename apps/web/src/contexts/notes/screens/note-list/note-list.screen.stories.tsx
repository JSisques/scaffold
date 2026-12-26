import type { Meta } from "@storybook/react-vite";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { NoteListScreen } from "./note-list.screen";

const note = {
  id: "1",
  title: "Hello",
  content: "First note",
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};

function dependencies(items: (typeof note)[]) {
  return fakeNoteClients({
    find: async () => ({ items, total: items.length, page: 1, pageSize: 20 }),
    create: async () => ({ id: "2" }),
  });
}

export default {
  component: NoteListScreen,
  parameters: { dependencies: dependencies([note]) },
} satisfies Meta<typeof NoteListScreen>;

export function Default() {
  return <NoteListScreen />;
}

export function Empty() {
  return <NoteListScreen />;
}

Empty.parameters = { dependencies: dependencies([]) };
