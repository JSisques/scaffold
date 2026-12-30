import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { TestProviders } from "@/core/testing/test-providers";
import { NoteDeleteDialog } from "./note-delete-dialog.component";

async function open(remove = vi.fn().mockResolvedValue({ id: "1" })) {
  const user = userEvent.setup();
  render(
    <TestProviders dependencies={fakeNoteClients({ remove })}>
      <NoteDeleteDialog note={{ id: "1", title: "Hello" }} />
    </TestProviders>,
  );
  const trigger = screen.getByRole("button", { name: "Delete Hello" });
  await user.click(trigger);
  return { user, remove, trigger };
}

const button = (name: string) => screen.getByRole("button", { name });
const closed = () =>
  waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());

describe("NoteDeleteDialog", () => {
  it("asks for confirmation and names the note", async () => {
    const { user, remove } = await open();

    const dialog = screen.getByRole("alertdialog", { name: "Delete note" });
    expect(dialog.textContent).toContain("“Hello”");
    await user.click(button("Cancel"));

    await closed();
    expect(remove).not.toHaveBeenCalled();
  });

  it("deletes the note and closes", async () => {
    const { user, remove } = await open();

    await user.click(button("Delete"));

    await closed();
    expect(remove.mock.calls).toStrictEqual([[{ id: "1" }]]);
  });

  it("disables the buttons while it deletes", async () => {
    const { user } = await open(vi.fn(() => new Promise<never>(() => {})));

    await user.click(button("Delete"));

    await waitFor(() =>
      expect(button("Delete")).toHaveProperty("disabled", true),
    );
    expect(button("Cancel")).toHaveProperty("disabled", true);
  });

  it("shows the error in the open dialog, and forgets it when opened again", async () => {
    const error = new ProblemDetailsError({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "server text",
      code: "NOTE_NOT_FOUND",
    });
    const { user, trigger } = await open(vi.fn().mockRejectedValue(error));

    await user.click(button("Delete"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "This note no longer exists.",
    );
    expect(screen.getByRole("alertdialog")).toBeDefined();

    await user.click(button("Cancel"));
    await closed();
    await user.click(trigger);

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
