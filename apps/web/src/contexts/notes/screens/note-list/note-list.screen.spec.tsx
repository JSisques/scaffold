import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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

function renderScreen(get: (url: string) => Promise<unknown>) {
  const http = { get } as unknown as IHttpClient;
  render(
    <TestProviders dependencies={{ http }}>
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
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows an error, and the notes after a retry", async () => {
    const get = vi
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
    renderScreen(get);

    await userEvent.click(
      await screen.findByRole("button", { name: "Try again" }),
    );

    expect(await screen.findByRole("cell", { name: "Hello" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("asks for the filter, sort and page that the user chooses", async () => {
    const get = vi.fn(async (url: string) =>
      page([note], 41, Number(/[?&]page=(\d+)/.exec(url)![1])),
    );
    renderScreen(get);
    const user = userEvent.setup();
    const asked = () => get.mock.lastCall![0];

    await user.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(asked()).toBe("/notes?page=2&pageSize=20"));

    await user.click(screen.getByRole("button", { name: "Created" }));
    await waitFor(() =>
      expect(asked()).toBe("/notes?sort=createdAt&page=1&pageSize=20"),
    );

    await user.type(
      screen.getByRole("textbox", { name: "Filter by title" }),
      "Hel",
    );
    await waitFor(() =>
      expect(asked()).toBe(
        "/notes?filter[title][contains]=Hel&sort=createdAt&page=1&pageSize=20",
      ),
    );
  });
});
