import type { Meta } from "@storybook/react-vite";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { NoteDeleteDialog } from "./note-delete-dialog.component";

export default {
  component: NoteDeleteDialog,
  parameters: {
    dependencies: fakeNoteClients({ remove: async () => ({ id: "1" }) }),
  },
} satisfies Meta<typeof NoteDeleteDialog>;

export function Default() {
  return <NoteDeleteDialog note={{ id: "1", title: "Hello" }} />;
}
