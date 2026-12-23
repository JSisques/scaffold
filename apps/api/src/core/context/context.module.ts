import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from "@nestjs/common";
import { ExecutionContextMiddleware } from "./execution-context.middleware";

@Module({})
export class ContextModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(ExecutionContextMiddleware).forRoutes("{*splat}");
  }
}
