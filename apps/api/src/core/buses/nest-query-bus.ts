import type {
  Query,
  QueryResult,
  IQueryBus,
  IExecutionContext,
} from "@jsisques/ddd-kit/application";
import { Injectable } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import { runMessage } from "./run-message";

/** The kit's `IQueryBus` port over the `@nestjs/cqrs` bus. */
@Injectable()
export class NestQueryBus implements IQueryBus {
  constructor(private readonly queryBus: QueryBus) {}

  ask<TQuery extends Query<unknown>>(
    query: TQuery,
    context?: IExecutionContext,
  ): Promise<QueryResult<TQuery>> {
    return runMessage(query.id, context, () => this.queryBus.execute(query));
  }
}
