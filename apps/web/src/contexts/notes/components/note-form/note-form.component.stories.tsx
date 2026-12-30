import type { Meta } from "@storybook/react-vite";
import { NoteForm } from "./note-form.component";

export default { component: NoteForm } satisfies Meta<typeof NoteForm>;

export function Default() {
  return (
    <NoteForm
      defaultValues={{ title: "Hello", content: "First note" }}
      submitLabel="Save"
      isPending={false}
      onSubmit={() => {}}
    />
  );
}
