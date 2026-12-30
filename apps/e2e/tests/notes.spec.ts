import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";

const filter = (page: Page) =>
  page.getByRole("textbox", { name: "Filter by title" });

const noteRow = (page: Page, title: string) =>
  page.getByRole("table", { name: "Notes" }).getByRole("row", { name: title });

async function openNewNote(page: Page) {
  await page.getByRole("button", { name: "New note" }).click();
  return page.getByRole("dialog", { name: "New note" });
}

async function createNote(page: Page, title: string) {
  const dialog = await openNewNote(page);
  await dialog.getByRole("textbox", { name: "Title" }).fill(title);
  await dialog.getByRole("textbox", { name: "Content" }).fill("Some content");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
}

// The database can have notes of other runs, so each test filters the list by a
// text that only its notes have.
test.beforeEach(({ page }) => page.goto("/"));

test("creates a note and shows it in the list", async ({ page }) => {
  const title = `Created ${randomUUID()}`;
  await filter(page).fill(title);
  await expect(page.getByText("No notes found")).toBeVisible();

  await createNote(page, title);

  await expect(noteRow(page, title)).toBeVisible();
});

test("shows the error of the server in its field", async ({ page }) => {
  const dialog = await openNewNote(page);
  const title = dialog.getByRole("textbox", { name: "Title" });
  // The form accepts a NUL character, and only the api rejects it.
  await title.fill("a\0b");
  await dialog.getByRole("button", { name: "Create" }).click();

  await expect(title).toHaveAccessibleDescription("The text is not valid.");
  await expect(
    dialog.getByRole("textbox", { name: "Content" }),
  ).toHaveAccessibleDescription("");
});

test("keeps the filter after reloading the page", async ({ page }) => {
  const run = randomUUID();
  const kept = `${run} kept`;
  const other = `${run} other`;
  await filter(page).fill(run);
  await createNote(page, kept);
  await createNote(page, other);
  await expect(noteRow(page, kept)).toBeVisible();
  await expect(noteRow(page, other)).toBeVisible();

  await filter(page).fill(kept);
  await expect(noteRow(page, other)).toBeHidden();
  await page.reload();

  await expect(filter(page)).toHaveValue(kept);
  await expect(noteRow(page, kept)).toBeVisible();
  await expect(noteRow(page, other)).toBeHidden();
});
