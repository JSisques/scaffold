import type { NoteTrpcResponseDto } from "@/contexts/notes/transport/trpc/dtos/note-trpc-response/note-trpc.response.dto";

export class NotePageTrpcResponseDto {
  items!: NoteTrpcResponseDto[];
  total!: number;
  page!: number;
  pageSize!: number;
}
