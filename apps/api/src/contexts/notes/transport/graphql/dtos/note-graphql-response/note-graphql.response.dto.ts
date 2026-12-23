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

@ObjectType("CreatedNote")
export class NoteCreatedGraphqlResponseDto {
  @Field(() => String)
  id!: string;
}
