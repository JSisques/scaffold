import { Global, Module } from "@nestjs/common";
import { APP_CONFIG_TOKEN } from "./app-config-token.constants";
import { loadConfig } from "./load-config";

@Global()
@Module({
  providers: [
    { provide: APP_CONFIG_TOKEN, useFactory: () => loadConfig(process.env) },
  ],
  exports: [APP_CONFIG_TOKEN],
})
export class ConfigModule {}
