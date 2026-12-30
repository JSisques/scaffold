import { Field, ObjectType } from "@nestjs/graphql";

@ObjectType("DeletedNote")
export class NoteDeletedGraphqlResponseDto {
  @Field(() => String)
  id!: string;
}
