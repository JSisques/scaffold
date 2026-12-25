import { Field, Int, ObjectType } from "@nestjs/graphql";
import { NoteGraphqlResponseDto } from "@/contexts/notes/transport/graphql/dtos/note-graphql-response/note-graphql.response.dto";

@ObjectType("NotePage")
export class NotePageGraphqlResponseDto {
  @Field(() => [NoteGraphqlResponseDto])
  items!: NoteGraphqlResponseDto[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  pageSize!: number;
}
