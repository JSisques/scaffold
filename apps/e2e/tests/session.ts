import { expect, type Page } from "@playwright/test";

/**
 * Signs in at the local provider, with a session of its own. It accepts any
 * name, and `reader` can only read.
 */
export async function signIn(page: Page, user = "e2e") {
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByPlaceholder("Enter any user/subject").fill(user);
  await page.getByRole("button", { name: "Sign-in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}
