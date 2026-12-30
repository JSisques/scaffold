import { TrpcModule } from "@jsisques/nestjs-kit/trpc";
import { Module } from "@nestjs/common";
import { APP_ROUTER } from "./app-router.constants";
import { ContextsModule } from "./contexts/contexts.module";
import { CoreModule } from "./core/core.module";
import { versionNeutral } from "./core/http/version-neutral";

const APP_MODULES = [
  CoreModule,
  ContextsModule,
  // tRPC: here and not in `CoreModule`, because its routers are of the contexts.
  versionNeutral(
    TrpcModule.forRoot({
      routers: APP_ROUTER,
      maxBatchSize: 10,
      maxSubscriptions: 5,
    }),
  ),
];

@Module({
  imports: [...APP_MODULES],
})
export class AppModule {}
