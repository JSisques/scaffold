import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NoteForm } from "./note-form.component";

describe("NoteForm", () => {
  it("gives all the values, and apart the ones that changed", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <NoteForm
        defaultValues={{ title: "Hello", content: "World" }}
        submitLabel="Send"
        isPending={false}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "Title" }), "!");
    await user.click(screen.getByRole("button", { name: "Send" }));

    const [{ values, changes }] = onSubmit.mock.calls[0]!;
    expect(values).toStrictEqual({ title: "Hello!", content: "World" });
    expect(changes).toStrictEqual({ title: "Hello!" });
  });
});
