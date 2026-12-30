import type { Criteria } from "@jsisques/ddd-kit/domain";
import { criteriaToQueryString } from "@jsisques/ddd-kit/presentation";
import type {
  NoteControllerCreateV1Payload,
  NoteCreatedRestResponseDto,
  NotePageRestResponseDto,
  NoteRestResponseDto,
} from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Names the notes in the query keys of the hooks. */
export const NOTE_QUERY_RESOURCE = "notes";

export type INote = NoteRestResponseDto;

export type INewNote = NoteControllerCreateV1Payload;

export type INoteCreated = NoteCreatedRestResponseDto;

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
