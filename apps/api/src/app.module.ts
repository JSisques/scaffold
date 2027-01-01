import { TrpcModule } from "@jsisques/nestjs-kit/trpc";
import { Module } from "@nestjs/common";
import { APP_ROUTER } from "./app-router.constants";
import { ContextsModule } from "./contexts/contexts.module";
import { CoreModule } from "./core/core.module";
import { versionNeutral } from "./core/http/version-neutral";

// setup:if trpc
// Here and not in `CoreModule`, because its routers are of the contexts.
const trpcModule = TrpcModule.forRoot({
  routers: APP_ROUTER,
  maxBatchSize: 10,
  maxSubscriptions: 5,
});
versionNeutral(trpcModule); // setup:if versioned
// setup:end

const APP_MODULES = [
  CoreModule,
  ContextsModule,
  trpcModule, // setup:if trpc
];

@Module({
  imports: [...APP_MODULES],
})
export class AppModule {}
