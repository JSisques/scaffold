import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { NoteCreatedMcpResponseDto } from "@/contexts/notes/transport/mcp/dtos/note-created-mcp-response/note-created-mcp.response.dto";
import type { NotePageMcpResponseDto } from "@/contexts/notes/transport/mcp/dtos/note-page-mcp-response/note-page-mcp.response.dto";
import type { NoteMcpResponseDto } from "@/contexts/notes/transport/mcp/dtos/note-mcp-response/note-mcp.response.dto";

@Injectable()
export class NoteMcpMapper {
  toResponse(note: NoteViewModel): NoteMcpResponseDto {
    return {
      id: note.id,
      title: note.title,
      content: note.content,
      createdAt: note.createdAt.toISOString(),
      version: note.version,
    };
  }

  toPageResponse(page: PaginatedResult<NoteViewModel>): NotePageMcpResponseDto {
    return {
      items: page.items.map((note) => this.toResponse(note)),
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
    };
  }

  toCreatedResponse(result: INoteCreateResult): NoteCreatedMcpResponseDto {
    return { id: result.id };
  }
}
