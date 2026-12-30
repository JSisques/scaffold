import type { Criteria } from "@jsisques/ddd-kit/domain";
import { NOTE_CREATE_MUTATION } from "@/contexts/notes/api/graphql/mutations/note-create/note-create.graphql-mutation";
import { NOTE_FIND_BY_CRITERIA_QUERY } from "@/contexts/notes/api/graphql/queries/note-find-by-criteria/note-find-by-criteria.graphql-query";
import type {
  INoteCreateMutation,
  INoteCreateMutationVariables,
  INoteFindByCriteriaQuery,
  INoteFindByCriteriaQueryVariables,
} from "@/core/api/graphql.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { graphqlClient } from "@/core/dependencies/graphql-client";

/** Names the notes in the query keys of the hooks. */
export const NOTE_QUERY_RESOURCE = "notes";

export type INote = INoteFindByCriteriaQuery["notes"]["items"][number];

export type INewNote = INoteCreateMutationVariables["input"];

export type INoteCreated = INoteCreateMutation["createNote"];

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
