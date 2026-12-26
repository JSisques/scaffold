import type { Criteria } from "@jsisques/ddd-kit/domain";
import {
  criteriaToQueryString,
  type IPageData,
} from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";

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
  http: IHttpClient,
  criteria: Criteria,
  signal: AbortSignal,
): Promise<IPageData<INote>> {
  return http.get<IPageData<INote>>(
    `/notes?${criteriaToQueryString(criteria)}`,
    { signal },
  );
}

export function createNote(
  http: IHttpClient,
  note: INewNote,
): Promise<INoteCreated> {
  return http.post<INoteCreated>("/notes", { body: note });
}
