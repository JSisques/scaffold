import type { IHttpClient } from "@jsisques/react-kit/http";
import type {
  INoteDraft,
  INoteWriteRepository,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import type { INoteCreatedRestResponse } from "@/contexts/notes/infrastructure/api/rest/responses/note-created/note-created.rest-response";

export class NoteWriteRestRepository implements INoteWriteRepository {
  constructor(private readonly http: IHttpClient) {}

  create(note: INoteDraft): Promise<INoteCreatedRestResponse> {
    return this.http.post<INoteCreatedRestResponse>("/notes", {
      body: { title: note.title.value, content: note.content.value },
    });
  }
}
