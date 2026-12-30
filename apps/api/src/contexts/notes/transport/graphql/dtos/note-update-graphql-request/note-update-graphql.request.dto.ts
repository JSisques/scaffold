import { Field, InputType } from "@nestjs/graphql";

// A field left out does not change. GraphQL also lets an explicit null in, which
// the domain refuses.
@InputType("NoteUpdateInput")
export class NoteUpdateGraphqlRequestDto {
  @Field(() => String)
  id!: string;

  @Field(() => String, { nullable: true })
  title?: string;

  @Field(() => String, { nullable: true })
  content?: string;
}
