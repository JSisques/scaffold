import type {
  IProblemDetails,
  IRequestIssue,
} from "@jsisques/ddd-kit/transport";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

class RequestIssue implements IRequestIssue {
  @ApiProperty()
  detail!: string;

  @ApiPropertyOptional({ description: "Where it is in the body" })
  pointer?: string;

  @ApiPropertyOptional({ description: "Its name in the query" })
  parameter?: string;

  @ApiPropertyOptional()
  code?: string;
}

/** The body of the errors, which `HttpErrorsModule` writes. */
export class ProblemDetails implements IProblemDetails {
  @ApiProperty()
  type!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: "integer" })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiPropertyOptional()
  instance?: string;

  @ApiProperty()
  code!: string;

  @ApiPropertyOptional({ type: [RequestIssue] })
  errors?: RequestIssue[];
}
