import { Field, ObjectType } from "@nestjs/graphql";

@ObjectType("CreatedNote")
export class NoteCreatedGraphqlResponseDto {
  @Field(() => String)
  id!: string;
}
