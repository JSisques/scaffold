import { Field, InputType, Int } from "@nestjs/graphql";

@InputType("NoteFilterInput")
export class NoteFilterGraphqlRequestDto {
  @Field(() => String)
  field!: string;

  @Field(() => String)
  operator!: string;

  /** Every operator but `in`; an explicit null is a value. */
  @Field(() => String, { nullable: true })
  value?: string | null;

  /** The values of `in`. */
  @Field(() => [String], { nullable: true })
  values?: string[] | null;
}

@InputType("NoteSortInput")
export class NoteSortGraphqlRequestDto {
  @Field(() => String)
  field!: string;

  @Field(() => String)
  direction!: string;
}

@InputType("NotePaginationInput")
export class NotePaginationGraphqlRequestDto {
  @Field(() => Int, { nullable: true })
  page?: number | null;

  @Field(() => Int, { nullable: true })
  pageSize?: number | null;
}
