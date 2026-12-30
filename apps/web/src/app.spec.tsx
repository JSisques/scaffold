import { createQueryClient } from "@jsisques/react-kit/query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "@/app";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { fakeSession } from "@/core/testing/fake-session";

describe("App", () => {
  it("lists the notes of the API and shows the one it creates", async () => {
    const titles = ["First"];
    const find = vi.fn<(query: string) => Promise<unknown>>(async () => {
      const items = titles.map((title) => ({
        id: title,
        title,
        content: "",
        createdAt: "2026-01-02T03:04:05.000Z",
        version: 1,
      }));
      return { items, total: items.length, page: 1, pageSize: 20 };
    });
    const create = async (note: unknown) => {
      titles.push((note as { title: string }).title);
      return { id: "2" };
    };
    const user = userEvent.setup();
    render(
      <App
        dependencies={{
          logger: { log() {} },
          session: fakeSession(),
          ...fakeNoteClients({ find, create }),
        }}
        queryClient={createQueryClient()}
      />,
    );
    await screen.findByRole("cell", { name: "First" });
    expect(find.mock.calls[0]![0]).toBe("page=1&pageSize=20");

    await user.click(screen.getByRole("button", { name: "New note" }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Second");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByRole("cell", { name: "Second" })).toBeDefined();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
