import { ApiProperty } from "@nestjs/swagger";

export class NoteReportRequestedRestResponseDto {
  @ApiProperty()
  jobId!: string;
}
