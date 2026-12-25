import type { Meta } from "@storybook/react-vite";
import { NoteCreateDialog } from "./note-create-dialog.component";

export default {
  component: NoteCreateDialog,
  parameters: {
    dependencies: {
      notes: { create: { execute: async () => ({ id: "1" }) } },
    },
  },
} satisfies Meta<typeof NoteCreateDialog>;

export function Default() {
  return <NoteCreateDialog />;
}
