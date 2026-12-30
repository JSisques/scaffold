import { ApiProperty } from "@nestjs/swagger";
import { NoteRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-rest-response/note-rest.response.dto";

export class NotePageRestResponseDto {
  @ApiProperty({ type: [NoteRestResponseDto] })
  items!: NoteRestResponseDto[];

  @ApiProperty({ type: "integer" })
  total!: number;

  @ApiProperty({ type: "integer" })
  page!: number;

  @ApiProperty({ type: "integer" })
  pageSize!: number;
}
