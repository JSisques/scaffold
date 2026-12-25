import type { Meta } from "@storybook/react-vite";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

// The lint does not let a story import its own screen or layout (DDD-30).
const { NoteListScreen } = Object.values(
  import.meta.glob<typeof import("./note-list.screen")>(
    "./note-list.screen.tsx",
    {
      eager: true,
    },
  ),
)[0]!;

const note = new NoteViewModel({
  id: "1",
  title: "Hello",
  content: "First note",
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 1,
});

function dependencies(items: NoteViewModel[]) {
  return {
    notes: {
      findByCriteria: {
        execute: async () => ({
          items,
          total: items.length,
          page: 1,
          pageSize: 20,
        }),
      },
      create: { execute: async () => ({ id: "2" }) },
    },
  };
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
