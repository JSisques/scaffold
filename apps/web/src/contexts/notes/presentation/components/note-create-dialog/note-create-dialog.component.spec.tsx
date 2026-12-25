import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { NoteCreateDialog } from "./note-create-dialog.component";

async function open(execute = vi.fn().mockResolvedValue({ id: "1" })) {
  const notes = { findByCriteria: { execute: vi.fn() }, create: { execute } };
  const user = userEvent.setup();
  render(
    <TestProviders dependencies={{ notes }}>
      <NoteCreateDialog />
    </TestProviders>,
  );
  await user.click(screen.getByRole("button", { name: "New note" }));
  return { user, execute };
}

const field = (name: string) => screen.getByRole("textbox", { name });
const submit = () => screen.getByRole("button", { name: "Create" });

function problem(
  issues: { detail: string; pointer?: string; code?: string }[],
) {
  return new ProblemDetailsError({
    type: "about:blank",
    title: "Bad Request",
    status: 400,
    detail: "Invalid",
    code: issues.length > 0 ? "INVALID_REQUEST" : "INVALID_STRING",
    issues,
  });
}

describe("NoteCreateDialog", () => {
  it("sends the note and closes", async () => {
    const { user, execute } = await open();

    await user.type(field("Title"), "Hello");
    await user.type(field("Content"), "World");
    await user.click(submit());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const [command] = execute.mock.calls[0]!;
    expect([command.title.value, command.content.value]).toEqual([
      "Hello",
      "World",
    ]);
  });

  it("requires a title, not a content", async () => {
    const { user, execute } = await open();

    await user.click(submit());

    expect(screen.getByRole("alert").textContent).toBe("Write a title");
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([
    ["Title", 120],
    ["Content", 10_000],
  ])("limits the length of %s to %i", async (name, max) => {
    const { user, execute } = await open();

    await user.type(field("Title"), "a");
    await user.clear(field(name));
    await user.click(field(name));
    await user.paste("a".repeat(max + 1));
    await user.click(submit());

    expect(screen.getByRole("alert").textContent).toBe(
      `At most ${max} characters`,
    );
    expect(execute).not.toHaveBeenCalled();
  });

  it("shows the error of a field on that field", async () => {
    const error = problem([
      { detail: "server text", pointer: "#/content", code: "INVALID_STRING" },
    ]);
    const { user } = await open(vi.fn().mockRejectedValue(error));

    await user.type(field("Title"), "Hello");
    await user.click(submit());

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).not.toContain("server text");
    expect(field("Content").getAttribute("aria-describedby")).toContain(
      alert.id,
    );
    expect(field("Content").getAttribute("aria-invalid")).toBe("true");
    expect(field("Title").getAttribute("aria-invalid")).not.toBe("true");
  });

  it("shows an error without a field on the form", async () => {
    const { user } = await open(vi.fn().mockRejectedValue(problem([])));

    await user.type(field("Title"), "Hello");
    await user.click(submit());

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).not.toBe("");
    expect(field("Title").getAttribute("aria-invalid")).not.toBe("true");
    expect(field("Content").getAttribute("aria-invalid")).not.toBe("true");
    expect((field("Title") as HTMLInputElement).value).toBe("Hello");
  });
});
