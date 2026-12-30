import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import type { INoteUpdateResult } from "@/contexts/notes/application/commands/note-update/note-update.result";
import type { NoteUpdatedMcpResponseDto } from "@/contexts/notes/transport/mcp/dtos/note-updated-mcp-response/note-updated-mcp.response.dto";
import type { INoteDeleteResult } from "@/contexts/notes/application/commands/note-delete/note-delete.result";
import type { NoteDeletedMcpResponseDto } from "@/contexts/notes/transport/mcp/dtos/note-deleted-mcp-response/note-deleted-mcp.response.dto";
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

  toUpdatedResponse(result: INoteUpdateResult): NoteUpdatedMcpResponseDto {
    return { id: result.id };
  }

  toDeletedResponse(result: INoteDeleteResult): NoteDeletedMcpResponseDto {
    return { id: result.id };
  }
}
