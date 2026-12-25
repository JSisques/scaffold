import type { INoteRestResponse } from "@/contexts/notes/infrastructure/api/rest/responses/note/note.rest-response";

export interface INotePageRestResponse {
  items: INoteRestResponse[];
  total: number;
  page: number;
  pageSize: number;
}
