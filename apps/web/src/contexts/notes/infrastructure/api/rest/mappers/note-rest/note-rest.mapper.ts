import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { INotePageRestResponse } from "@/contexts/notes/infrastructure/api/rest/responses/note-page/note-page.rest-response";
import type { INoteRestResponse } from "@/contexts/notes/infrastructure/api/rest/responses/note/note.rest-response";

export class NoteRestMapper {
  toViewModel(response: INoteRestResponse): NoteViewModel {
    return new NoteViewModel({
      id: response.id,
      title: response.title,
      content: response.content,
      createdAt: new Date(response.createdAt),
      version: response.version,
    });
  }

  toPage(response: INotePageRestResponse): PaginatedResult<NoteViewModel> {
    return new PaginatedResult(
      response.items.map((item) => this.toViewModel(item)),
      response.total,
      response.page,
      response.pageSize,
    );
  }
}
