import { ApiProperty } from "@nestjs/swagger";

export class NoteCreatedRestResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;
}
