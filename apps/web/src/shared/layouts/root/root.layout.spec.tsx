import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { fakeSession } from "@/core/testing/fake-session";
import { TestProviders } from "@/core/testing/test-providers";
import { RootLayout } from "./root.layout";

describe("RootLayout", () => {
  it("shows the controls, and an error of the page with a retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const logger = { log: vi.fn() };
    let fails = true;
    function Page() {
      if (fails) throw new Error("broken");
      return <p>The page</p>;
    }

    render(
      <TestProviders dependencies={{ logger }}>
        <Routes>
          <Route element={<RootLayout />}>
            <Route index element={<Page />} />
          </Route>
        </Routes>
      </TestProviders>,
    );

    expect(screen.getByRole("combobox", { name: "Language" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Dark theme" })).toBeDefined();
    expect(screen.getByRole("alert")).toBeDefined();
    expect(logger.log).toHaveBeenCalled();

    fails = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByText("The page")).toBeDefined();
  });

  it("offers to sign out only with a session", async () => {
    const signOut = vi.fn(async () => {});
    const view = (session: ReturnType<typeof fakeSession>) => (
      <TestProviders dependencies={{ session }}>
        <RootLayout />
      </TestProviders>
    );
    const signedIn = render(view(fakeSession({ signOut })));

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();

    signedIn.unmount();
    render(view(fakeSession({ status: "signed-out" })));
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
});
