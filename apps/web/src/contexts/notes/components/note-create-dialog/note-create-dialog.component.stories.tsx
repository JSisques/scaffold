import type { Meta } from "@storybook/react-vite";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { NoteCreateDialog } from "./note-create-dialog.component";

export default {
  component: NoteCreateDialog,
  parameters: { dependencies: fakeNoteClients({}) },
} satisfies Meta<typeof NoteCreateDialog>;

export function Default() {
  return <NoteCreateDialog />;
}
