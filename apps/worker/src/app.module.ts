import { Module } from "@nestjs/common";
import { ContextsModule } from "./contexts/contexts.module";
import { CoreModule } from "./core/core.module";

const APP_MODULES = [CoreModule, ContextsModule];

@Module({
  imports: [...APP_MODULES],
})
export class AppModule {}
