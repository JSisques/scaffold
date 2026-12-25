import type { NoteRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-rest-response/note-rest.response.dto";

export class NotePageRestResponseDto {
  items!: NoteRestResponseDto[];
  total!: number;
  page!: number;
  pageSize!: number;
}
