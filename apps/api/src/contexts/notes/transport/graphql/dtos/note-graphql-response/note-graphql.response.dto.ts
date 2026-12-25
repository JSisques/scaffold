import { Field, Int, ObjectType } from "@nestjs/graphql";

@ObjectType("Note")
export class NoteGraphqlResponseDto {
  @Field(() => String)
  id!: string;

  @Field(() => String)
  title!: string;

  @Field(() => String)
  content!: string;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Int)
  version!: number;
}
