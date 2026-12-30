import { Field, ObjectType } from "@nestjs/graphql";

@ObjectType("UpdatedNote")
export class NoteUpdatedGraphqlResponseDto {
  @Field(() => String)
  id!: string;
}
