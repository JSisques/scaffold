import type { Criteria } from "@jsisques/ddd-kit/domain";
import { NOTE_CREATE_MUTATION } from "@/contexts/notes/api/graphql/mutations/note-create/note-create.graphql-mutation";
import { NOTE_DELETE_MUTATION } from "@/contexts/notes/api/graphql/mutations/note-delete/note-delete.graphql-mutation";
import { NOTE_UPDATE_MUTATION } from "@/contexts/notes/api/graphql/mutations/note-update/note-update.graphql-mutation";
import { NOTE_FIND_BY_CRITERIA_QUERY } from "@/contexts/notes/api/graphql/queries/note-find-by-criteria/note-find-by-criteria.graphql-query";
import type {
  INoteCreateMutation,
  INoteCreateMutationVariables,
  INoteDeleteMutation,
  INoteDeleteMutationVariables,
  INoteFindByCriteriaQuery,
  INoteFindByCriteriaQueryVariables,
  INoteUpdateMutation,
  INoteUpdateMutationVariables,
} from "@/core/api/graphql.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { graphqlClient } from "@/core/dependencies/graphql-client";

/** Names the notes in the query keys of the hooks. */
export const NOTE_QUERY_RESOURCE = "notes";

export type INote = INoteFindByCriteriaQuery["notes"]["items"][number];

export type INewNote = INoteCreateMutationVariables["input"];

export type INoteCreated = INoteCreateMutation["createNote"];

/** The fields that are not here stay as they are. */
export type INoteUpdate = INoteUpdateMutationVariables["input"];

export type INoteUpdated = INoteUpdateMutation["updateNote"];

export type INoteDelete = INoteDeleteMutationVariables["input"];

export type INoteDeleted = INoteDeleteMutation["deleteNote"];

export async function findNotes(
  { graphql = graphqlClient }: Pick<IDependencies, "graphql">,
  { filters, sorts, pagination }: Criteria,
  signal: AbortSignal,
): Promise<INoteFindByCriteriaQuery["notes"]> {
  // A date of a filter is sent as ISO 8601, which the api reads.
  const variables: INoteFindByCriteriaQueryVariables = {
    criteria: {
      filters: [...filters],
      sorts: [...sorts],
      ...(pagination && { pagination: { ...pagination } }),
    },
  };
  const { notes } = await graphql.graphql<INoteFindByCriteriaQuery>(
    NOTE_FIND_BY_CRITERIA_QUERY,
    { variables, signal },
  );
  return notes;
}

export async function createNote(
  { graphql = graphqlClient }: Pick<IDependencies, "graphql">,
  note: INewNote,
): Promise<INoteCreated> {
  const variables: INoteCreateMutationVariables = { input: note };
  const { createNote: created } = await graphql.graphql<INoteCreateMutation>(
    NOTE_CREATE_MUTATION,
    { variables },
  );
  return created;
}

export async function updateNote(
  { graphql = graphqlClient }: Pick<IDependencies, "graphql">,
  note: INoteUpdate,
): Promise<INoteUpdated> {
  const variables: INoteUpdateMutationVariables = { input: note };
  const { updateNote: updated } = await graphql.graphql<INoteUpdateMutation>(
    NOTE_UPDATE_MUTATION,
    { variables },
  );
  return updated;
}

export async function deleteNote(
  { graphql = graphqlClient }: Pick<IDependencies, "graphql">,
  note: INoteDelete,
): Promise<INoteDeleted> {
  const variables: INoteDeleteMutationVariables = { input: note };
  const { deleteNote: deleted } = await graphql.graphql<INoteDeleteMutation>(
    NOTE_DELETE_MUTATION,
    { variables },
  );
  return deleted;
}
