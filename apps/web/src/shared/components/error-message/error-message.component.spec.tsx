import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ErrorMessage } from "./error-message.component";

const error = new ProblemDetailsError({
  type: "about:blank",
  title: "Offline",
  status: 0,
  detail: "fetch failed",
  code: "NETWORK_ERROR",
});

describe("ErrorMessage", () => {
  it("shows the translated error and retries", async () => {
    const onRetry = vi.fn();
    render(<ErrorMessage error={error} onRetry={onRetry} />);

    expect(screen.getByRole("alert").textContent).not.toContain("fetch failed");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
