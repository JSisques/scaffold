import { ApiProperty } from "@nestjs/swagger";

export class NoteUpdatedRestResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;
}
