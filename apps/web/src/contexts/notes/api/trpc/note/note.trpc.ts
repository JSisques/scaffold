import type { Criteria } from "@jsisques/ddd-kit/domain";
import type { AppRouter } from "@repo/api";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { trpcClient } from "@/core/dependencies/trpc-client";

type Inputs = inferRouterInputs<AppRouter>["notes"];
type Outputs = inferRouterOutputs<AppRouter>["notes"];

/** Names the notes in the query keys of the hooks. */
export const NOTE_QUERY_RESOURCE = "notes";

export type INote = Outputs["findByCriteria"]["items"][number];

export type INewNote = Inputs["create"];

export type INoteCreated = Outputs["create"];

/** The fields that are not here stay as they are. */
export type INoteUpdate = Inputs["update"];

export type INoteUpdated = Outputs["update"];

export type INoteDelete = Inputs["delete"];

export type INoteDeleted = Outputs["delete"];

// The api reads the values as text, and a date as ISO 8601.
const toText = (value: unknown) =>
  value instanceof Date ? value.toISOString() : String(value);

export function findNotes(
  { trpc = trpcClient }: Pick<IDependencies, "trpc">,
  { filters, sorts, pagination }: Criteria,
  signal: AbortSignal,
): Promise<Outputs["findByCriteria"]> {
  const input: Inputs["findByCriteria"] = {
    filters: filters.map(({ field, operator, value }) => ({
      field,
      operator,
      value: Array.isArray(value) ? value.map(toText) : toText(value),
    })),
    sorts: [...sorts],
    ...(pagination && { pagination: { ...pagination } }),
  };
  return trpc.notes.findByCriteria.query(input, { signal });
}

export function createNote(
  { trpc = trpcClient }: Pick<IDependencies, "trpc">,
  note: INewNote,
): Promise<INoteCreated> {
  return trpc.notes.create.mutate(note);
}

export function updateNote(
  { trpc = trpcClient }: Pick<IDependencies, "trpc">,
  note: INoteUpdate,
): Promise<INoteUpdated> {
  return trpc.notes.update.mutate(note);
}

export function deleteNote(
  { trpc = trpcClient }: Pick<IDependencies, "trpc">,
  note: INoteDelete,
): Promise<INoteDeleted> {
  return trpc.notes.delete.mutate(note);
}
