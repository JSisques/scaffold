import type { NoteMcpResponseDto } from "@/contexts/notes/transport/mcp/dtos/note-mcp-response/note-mcp.response.dto";

export class NotePageMcpResponseDto {
  items!: NoteMcpResponseDto[];
  total!: number;
  page!: number;
  pageSize!: number;
}
