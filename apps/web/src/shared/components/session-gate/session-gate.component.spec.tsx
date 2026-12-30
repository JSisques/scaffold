import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { fakeSession, type IFakeSession } from "@/core/testing/fake-session";
import { TestProviders } from "@/core/testing/test-providers";
import { SessionGate } from "./session-gate.component";

function renderGate(fake: IFakeSession) {
  render(
    <TestProviders dependencies={{ session: fakeSession(fake) }}>
      <SessionGate>
        <p>The app</p>
      </SessionGate>
    </TestProviders>,
  );
}

describe("SessionGate", () => {
  it("says that it restores the session", () => {
    renderGate({ status: "restoring" });

    expect(screen.getByRole("status").textContent).toBe("Signing in…");
    expect(screen.queryByText("The app")).toBeNull();
  });

  it("offers to sign in without a session", async () => {
    const signIn = vi.fn(async () => {});
    renderGate({ status: "signed-out", signIn });

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(signIn).toHaveBeenCalledOnce();
    expect(screen.queryByText("The app")).toBeNull();
  });

  it("shows the app with a session", () => {
    renderGate({ status: "signed-in" });

    expect(screen.getByText("The app")).toBeDefined();
  });

  it("shows what failed, with a retry", async () => {
    const retry = vi.fn();
    const error = new ProblemDetailsError({
      type: "about:blank",
      title: "Error",
      status: 503,
      detail: "boom",
      code: "PROVIDER_UNAVAILABLE",
    });
    renderGate({ status: "restoring", failure: { error, retry } });

    expect(screen.getByRole("alert").textContent).toContain(
      "The sign in service does not answer.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
