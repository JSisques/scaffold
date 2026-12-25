import type { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import { criteriaToQueryString } from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";
import type { INoteReadRepository } from "@/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { NoteRestMapper } from "@/contexts/notes/infrastructure/api/rest/mappers/note-rest/note-rest.mapper";
import type { INotePageRestResponse } from "@/contexts/notes/infrastructure/api/rest/responses/note-page/note-page.rest-response";

export class NoteReadRestRepository implements INoteReadRepository {
  constructor(
    private readonly http: IHttpClient,
    private readonly mapper: NoteRestMapper,
  ) {}

  async findByCriteria(
    criteria: Criteria,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<NoteViewModel>> {
    const response = await this.http.get<INotePageRestResponse>(
      `/notes?${criteriaToQueryString(criteria)}`,
      signal ? { signal } : {},
    );

    return this.mapper.toPage(response);
  }
}
