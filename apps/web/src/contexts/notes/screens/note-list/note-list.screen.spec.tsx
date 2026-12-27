import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { TestProviders } from "@/core/testing/test-providers";
import { NoteListScreen } from "./note-list.screen";

const note = {
  id: "1",
  title: "Hello",
  content: "World",
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};

const page = (items: (typeof note)[], total = items.length, number = 1) => ({
  items,
  total,
  page: number,
  pageSize: 20,
});

function renderScreen(find: (query: string) => Promise<unknown>) {
  render(
    <TestProviders dependencies={fakeNoteClients({ find })}>
      <NoteListScreen />
    </TestProviders>,
  );
}

describe("NoteListScreen", () => {
  it("shows that it is loading", () => {
    renderScreen(() => new Promise(() => {}));

    expect(screen.getByRole("status").textContent).toBe("Loading notes…");
  });

  it("shows that there are no notes", async () => {
    renderScreen(async () => page([]));

    expect(await screen.findByText("No notes found")).toBeDefined();
    expect(screen.getByRole("columnheader", { name: "Title" })).toBeDefined();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("shows an error, and the notes after a retry", async () => {
    const find = vi
      .fn()
      .mockRejectedValueOnce(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 500,
          detail: "boom",
          code: "INTERNAL_ERROR",
        }),
      )
      .mockResolvedValue(page([note]));
    renderScreen(find);

    await userEvent.click(
      await screen.findByRole("button", { name: "Try again" }),
    );

    expect(await screen.findByRole("cell", { name: "Hello" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the notes and says that it updates while another page loads", async () => {
    const find = vi
      .fn()
      .mockResolvedValueOnce(page([note], 41))
      .mockReturnValue(new Promise(() => {}));
    renderScreen(find);

    await userEvent.click(await screen.findByRole("button", { name: "Next" }));

    expect(await screen.findByText("Updating notes…")).toBeDefined();
    expect(screen.getByRole("cell", { name: "Hello" })).toBeDefined();
  });

  it("asks for the filter, sort and page that the user chooses", async () => {
    const find = vi.fn(async (query: string) =>
      page([note], 41, Number(new URLSearchParams(query).get("page"))),
    );
    renderScreen(find);
    const user = userEvent.setup();
    const asked = () => find.mock.lastCall![0];

    await user.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(asked()).toBe("page=2&pageSize=20"));

    await user.click(screen.getByRole("button", { name: "Created" }));
    await waitFor(() =>
      expect(asked()).toBe("sort=createdAt&page=1&pageSize=20"),
    );

    await user.type(
      screen.getByRole("textbox", { name: "Filter by title" }),
      "Hel",
    );
    await waitFor(() =>
      expect(asked()).toBe(
        "filter[title][contains]=Hel&sort=createdAt&page=1&pageSize=20",
      ),
    );
  });
});
