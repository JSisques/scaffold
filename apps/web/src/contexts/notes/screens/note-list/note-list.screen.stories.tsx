import type { IHttpClient } from "@jsisques/react-kit/http";
import type { Meta } from "@storybook/react-vite";
import { NoteListScreen } from "./note-list.screen";

const note = {
  id: "1",
  title: "Hello",
  content: "First note",
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};

function dependencies(items: (typeof note)[]) {
  const http = {
    get: async () => ({ items, total: items.length, page: 1, pageSize: 20 }),
    post: async () => ({ id: "2" }),
  } as unknown as IHttpClient;

  return { http };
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
