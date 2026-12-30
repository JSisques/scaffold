import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { TestProviders } from "@/core/testing/test-providers";
import { NoteUpdateDialog } from "./note-update-dialog.component";

const note = { id: "1", title: "Hello", content: "World" };

async function open(update = vi.fn().mockResolvedValue({ id: "1" })) {
  const user = userEvent.setup();
  render(
    <TestProviders dependencies={fakeNoteClients({ update })}>
      <NoteUpdateDialog note={note} />
    </TestProviders>,
  );
  const trigger = screen.getByRole("button", { name: "Edit Hello" });
  await user.click(trigger);
  return { user, update, trigger };
}

const field = (name: string) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const save = () => screen.getByRole("button", { name: "Save" });
const closed = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

const problem = (
  status: number,
  code: string,
  issues: { detail: string; pointer?: string; code?: string }[] = [],
) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "server text",
    code,
    issues,
  });

describe("NoteUpdateDialog", () => {
  it("starts with the note", async () => {
    await open();

    expect(screen.getByRole("dialog", { name: "Edit note" })).toBeDefined();
    expect(field("Title").value).toBe("Hello");
    expect(field("Content").value).toBe("World");
  });

  it.each([
    ["Title", { title: "Bye" }],
    ["Content", { content: "Bye" }],
  ])("sends only %s when it is what changed", async (name, changes) => {
    const { user, update } = await open();

    await user.clear(field(name));
    await user.type(field(name), "Bye");
    await user.click(save());

    await closed();
    expect(update.mock.calls).toStrictEqual([[{ id: "1", ...changes }]]);
  });

  it("closes and sends nothing without changes", async () => {
    const { user, update } = await open();

    await user.type(field("Title"), "!{Backspace}");
    await user.click(save());

    await closed();
    expect(update).not.toHaveBeenCalled();
  });

  it("disables the button while it saves", async () => {
    const { user } = await open(vi.fn(() => new Promise<never>(() => {})));

    await user.type(field("Title"), "!");
    await user.click(save());

    await waitFor(() => expect(save()).toHaveProperty("disabled", true));
  });

  it("shows the error of a field on that field", async () => {
    const error = problem(400, "INVALID_REQUEST", [
      { detail: "x", pointer: "#/title", code: "INVALID_STRING" },
    ]);
    const { user } = await open(vi.fn().mockRejectedValue(error));

    await user.type(field("Title"), "!");
    await user.click(save());

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("The text is not valid.");
    expect(field("Title").getAttribute("aria-describedby")).toContain(alert.id);
    expect(field("Content").getAttribute("aria-invalid")).not.toBe("true");
  });

  it.each([
    [404, "NOTE_NOT_FOUND", "This note no longer exists."],
    [
      409,
      "VERSION_CONFLICT",
      "Someone changed this data before you. Reload it and try again.",
    ],
    [403, "FORBIDDEN", "You do not have permission to do this."],
  ])(
    "shows a %i in the open dialog, and forgets it when opened again",
    async (status, code, text) => {
      const { user, trigger } = await open(
        vi.fn().mockRejectedValue(problem(status, code)),
      );

      await user.type(field("Title"), "!");
      await user.click(save());

      expect((await screen.findByRole("alert")).textContent).toBe(text);
      expect(field("Title").value).toBe("Hello!");

      await user.keyboard("{Escape}");
      await closed();
      await user.click(trigger);

      expect(screen.queryByRole("alert")).toBeNull();
      expect(field("Title").value).toBe("Hello");
    },
  );
});
