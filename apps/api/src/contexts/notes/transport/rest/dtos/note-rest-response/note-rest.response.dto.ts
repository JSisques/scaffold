import { ApiProperty } from "@nestjs/swagger";

export class NoteRestResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ format: "date-time" })
  createdAt!: string;

  @ApiProperty({ type: "integer" })
  version!: number;
}
