import type { IHttpClient } from "@jsisques/react-kit/http";
import type { Meta } from "@storybook/react-vite";
import { NoteCreateDialog } from "./note-create-dialog.component";

const http = { post: async () => ({ id: "1" }) } as unknown as IHttpClient;

export default {
  component: NoteCreateDialog,
  parameters: { dependencies: { http } },
} satisfies Meta<typeof NoteCreateDialog>;

export function Default() {
  return <NoteCreateDialog />;
}
