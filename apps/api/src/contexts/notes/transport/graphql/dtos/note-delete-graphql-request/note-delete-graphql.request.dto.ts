import { Field, InputType } from "@nestjs/graphql";

@InputType("NoteDeleteInput")
export class NoteDeleteGraphqlRequestDto {
  @Field(() => String)
  id!: string;
}
