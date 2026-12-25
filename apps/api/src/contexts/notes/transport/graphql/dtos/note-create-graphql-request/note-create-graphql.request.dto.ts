import { Field, InputType } from "@nestjs/graphql";

@InputType("NoteCreateInput")
export class NoteCreateGraphqlRequestDto {
  @Field(() => String)
  title!: string;

  @Field(() => String)
  content!: string;
}
