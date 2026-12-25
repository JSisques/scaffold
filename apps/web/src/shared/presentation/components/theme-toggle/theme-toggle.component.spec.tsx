import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ThemeToggle } from "./theme-toggle.component";

describe("ThemeToggle", () => {
  it("changes the theme and offers the other one", async () => {
    render(<ThemeToggle />);

    await userEvent.click(screen.getByRole("button", { name: "Dark theme" }));

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Light theme" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
