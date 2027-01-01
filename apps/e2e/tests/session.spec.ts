import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./session.js";

const signInButton = (page: Page) =>
  page.getByRole("button", { name: "Sign in" });

test.beforeEach(({ page }) => page.goto("/?from=here"));

test("signs in, goes back to the page and keeps the session", async ({
  page,
}) => {
  await expect(signInButton(page)).toBeVisible();
  await expect(page.getByRole("table")).toBeHidden(); // setup:if notes

  await signIn(page);
  await expect(page).toHaveURL("/?from=here");
  await page.reload();

  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  // The refresh token is in a cookie that JavaScript cannot read.
  expect(await page.context().cookies()).toContainEqual(
    expect.objectContaining({ name: "auth_refresh", httpOnly: true }),
  );
});

test("signs out, also after a reload", async ({ page }) => {
  await signIn(page);

  const signedOut = page.waitForResponse("**/api/v1/auth/sign-out");
  await page.getByRole("button", { name: "Sign out" }).click();
  expect((await signedOut).status()).toBe(204);
  await expect(signInButton(page)).toBeVisible();
  await page.reload();

  await expect(signInButton(page)).toBeVisible();
});
