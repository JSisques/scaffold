import { Field, InputType } from "@nestjs/graphql";

@InputType("CreateNoteInput")
export class NoteCreateGraphqlRequestDto {
  @Field(() => String)
  title!: string;

  @Field(() => String)
  content!: string;
}
