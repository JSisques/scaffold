import { createQueryClient } from "@jsisques/react-kit/query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "@/app";
import { NoteCreateHandler } from "@/contexts/notes/application/commands/note-create/note-create.handler";
import { NoteFindByCriteriaHandler } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.handler";
import { NoteRestMapper } from "@/contexts/notes/infrastructure/api/rest/mappers/note-rest/note-rest.mapper";
import { NoteReadRestRepository } from "@/contexts/notes/infrastructure/api/rest/repositories/note-read-rest/note-read-rest.repository";
import { NoteWriteRestRepository } from "@/contexts/notes/infrastructure/api/rest/repositories/note-write-rest/note-write-rest.repository";
import { createHttpClient } from "@jsisques/react-kit/http";

describe("App", () => {
  it("lists the notes of the API and shows the one it creates", async () => {
    const titles = ["First"];
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      if (init.method === "POST") {
        titles.push(JSON.parse(init.body as string).title);
        return Response.json({ id: "2" }, { status: 201 });
      }
      const items = titles.map((title) => ({
        id: title,
        title,
        content: "",
        createdAt: "2026-01-02T03:04:05.000Z",
        version: 1,
      }));
      return Response.json({
        items,
        total: items.length,
        page: 1,
        pageSize: 20,
      });
    });
    vi.stubGlobal("fetch", fetch);
    const http = createHttpClient({ baseUrl: "/api" });
    const user = userEvent.setup();
    render(
      <App
        dependencies={{
          logger: { log() {} },
          notes: {
            findByCriteria: new NoteFindByCriteriaHandler(
              new NoteReadRestRepository(http, new NoteRestMapper()),
            ),
            create: new NoteCreateHandler(new NoteWriteRestRepository(http)),
          },
        }}
        queryClient={createQueryClient()}
      />,
    );
    await screen.findByRole("cell", { name: "First" });
    expect(fetch.mock.calls[0]![0]).toBe("/api/notes?page=1&pageSize=20");

    await user.click(screen.getByRole("button", { name: "New note" }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Second");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByRole("cell", { name: "Second" })).toBeDefined();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
