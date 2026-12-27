import type { Criteria } from "@jsisques/ddd-kit/domain";
import {
  criteriaToQueryString,
  type IPageData,
} from "@jsisques/ddd-kit/presentation";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Names the notes in the query keys of the hooks. */
export const NOTE_QUERY_RESOURCE = "notes";

export interface INote {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly createdAt: string;
  readonly version: number;
}

export interface INewNote {
  readonly title: string;
  readonly content: string;
}

export interface INoteCreated {
  readonly id: string;
}

export function findNotes(
  { http = httpClient }: Pick<IDependencies, "http">,
  criteria: Criteria,
  signal: AbortSignal,
): Promise<IPageData<INote>> {
  return http.get<IPageData<INote>>(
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
