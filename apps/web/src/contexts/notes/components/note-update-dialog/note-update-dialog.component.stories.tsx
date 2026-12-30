import type { Meta } from "@storybook/react-vite";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { NoteUpdateDialog } from "./note-update-dialog.component";

export default {
  component: NoteUpdateDialog,
  parameters: {
    dependencies: fakeNoteClients({ update: async () => ({ id: "1" }) }),
  },
} satisfies Meta<typeof NoteUpdateDialog>;

export function Default() {
  return (
    <NoteUpdateDialog
      note={{ id: "1", title: "Hello", content: "First note" }}
    />
  );
}
