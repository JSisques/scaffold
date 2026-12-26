import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LanguageSelect } from "./language-select.component";

describe("LanguageSelect", () => {
  it("changes the texts and remembers the language", async () => {
    render(<LanguageSelect />);

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Language" }),
      "Español",
    );

    expect(screen.getByRole("combobox", { name: "Idioma" })).toBeDefined();
    expect(document.documentElement.lang).toBe("es");
    expect(localStorage.getItem("i18nextLng")).toBe("es");
  });
});
