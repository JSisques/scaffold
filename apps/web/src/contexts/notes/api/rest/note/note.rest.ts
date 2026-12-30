import type { Criteria } from "@jsisques/ddd-kit/domain";
import { criteriaToQueryString } from "@jsisques/ddd-kit/presentation";
import type {
  NoteControllerCreateV1Payload,
  NoteControllerUpdateV1Payload,
  NoteCreatedRestResponseDto,
  NotePageRestResponseDto,
  NoteRestResponseDto,
  NoteUpdatedRestResponseDto,
} from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Names the notes in the query keys of the hooks. */
export const NOTE_QUERY_RESOURCE = "notes";

export type INote = NoteRestResponseDto;

export type INewNote = NoteControllerCreateV1Payload;

export type INoteCreated = NoteCreatedRestResponseDto;

/** The fields that are not here stay as they are. */
export type INoteUpdate = NoteControllerUpdateV1Payload & Pick<INote, "id">;

export type INoteUpdated = NoteUpdatedRestResponseDto;

export type INoteDelete = Pick<INote, "id">;

export type INoteDeleted = Pick<INote, "id">;

export function findNotes(
  { http = httpClient }: Pick<IDependencies, "http">,
  criteria: Criteria,
  signal: AbortSignal,
): Promise<NotePageRestResponseDto> {
  return http.get<NotePageRestResponseDto>(
    `/v1/notes?${criteriaToQueryString(criteria)}`,
    { signal },
  );
}

export function createNote(
  { http = httpClient }: Pick<IDependencies, "http">,
  note: INewNote,
): Promise<INoteCreated> {
  return http.post<INoteCreated>("/v1/notes", { body: note });
}

export function updateNote(
  { http = httpClient }: Pick<IDependencies, "http">,
  { id, ...changes }: INoteUpdate,
): Promise<INoteUpdated> {
  return http.patch<INoteUpdated>(`/v1/notes/${id}`, { body: changes });
}

export async function deleteNote(
  { http = httpClient }: Pick<IDependencies, "http">,
  { id }: INoteDelete,
): Promise<INoteDeleted> {
  // The api answers 204, with no body.
  await http.delete(`/v1/notes/${id}`);
  return { id };
}
