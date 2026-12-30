import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./session.js";

const filter = (page: Page) =>
  page.getByRole("textbox", { name: "Filter by title" });

const noteRow = (page: Page, title: string) =>
  page.getByRole("table", { name: "Notes" }).getByRole("row", { name: title });

async function openNewNote(page: Page) {
  await page.getByRole("button", { name: "New note" }).click();
  return page.getByRole("dialog", { name: "New note" });
}

async function openNoteAction(
  page: Page,
  action: "Edit" | "Delete",
  title: string,
) {
  await noteRow(page, title)
    .getByRole("button", { name: `${action} ${title}` })
    .click();
  return action === "Edit"
    ? page.getByRole("dialog", { name: "Edit note" })
    : page.getByRole("alertdialog", { name: "Delete note" });
}

async function deleteNote(page: Page, title: string) {
  const dialog = await openNoteAction(page, "Delete", title);
  await expect(dialog).toContainText(title);
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toBeHidden();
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
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await signIn(page);
});

test("creates a note and shows it in the list", async ({ page }) => {
  const title = `Created ${randomUUID()}`;
  await filter(page).fill(title);
  await expect(page.getByText("No notes found")).toBeVisible();

  await createNote(page, title);

  await expect(noteRow(page, title)).toBeVisible();
});

test("edits the title of a note and keeps its content", async ({ page }) => {
  const run = randomUUID();
  await filter(page).fill(run);
  await expect(page.getByText("No notes found")).toBeVisible();
  await createNote(page, `${run} before`);

  const dialog = await openNoteAction(page, "Edit", `${run} before`);
  await dialog.getByRole("textbox", { name: "Title" }).fill(`${run} after`);
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(dialog).toBeHidden();
  await expect(noteRow(page, `${run} after`)).toBeVisible();
  await expect(noteRow(page, `${run} before`)).toBeHidden();
  await openNoteAction(page, "Edit", `${run} after`);
  await expect(dialog.getByRole("textbox", { name: "Content" })).toHaveValue(
    "Some content",
  );
});

test("deletes a note after a confirmation", async ({ page }) => {
  const title = `Deleted ${randomUUID()}`;
  await filter(page).fill(title);
  await expect(page.getByText("No notes found")).toBeVisible();
  await createNote(page, title);

  await deleteNote(page, title);

  await expect(page.getByText("No notes found")).toBeVisible();
});

test("tells that another client deleted the note that is edited", async ({
  page,
  browser,
}) => {
  const title = `Gone ${randomUUID()}`;
  await filter(page).fill(title);
  await expect(page.getByText("No notes found")).toBeVisible();
  await createNote(page, title);
  const dialog = await openNoteAction(page, "Edit", title);

  const other = await browser.newPage();
  await other.goto("/");
  await signIn(other);
  await filter(other).fill(title);
  await deleteNote(other, title);
  await other.close();
  await dialog.getByRole("textbox", { name: "Title" }).fill(`${title} again`);
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(dialog.getByRole("alert")).toHaveText(
    "This note no longer exists.",
  );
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

test("renews the access token after a 401", async ({ page }) => {
  // The api gets a token that it rejects, once, as when it expires.
  await page.route(
    "**/api/v1/notes?*",
    (route) =>
      route.continue({
        headers: {
          ...route.request().headers(),
          authorization: "Bearer expired",
        },
      }),
    { times: 1 },
  );
  const renewed = page.waitForResponse("**/api/v1/auth/refresh");

  const title = `Renewed ${randomUUID()}`;
  await filter(page).fill(title);

  expect((await renewed).status()).toBe(200);
  await expect(page.getByText("No notes found")).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
});

test("tells a user without permission, who stays signed in", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "reader");
  const dialog = await openNewNote(page);
  await dialog.getByRole("textbox", { name: "Title" }).fill("Not allowed");
  await dialog.getByRole("button", { name: "Create" }).click();

  await expect(dialog.getByRole("alert")).toHaveText(
    "You do not have permission to do this.",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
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
