import { Global, Module } from "@nestjs/common";
import { APP_CONFIG_TOKEN } from "./app-config-token.constants";
import { loadConfig } from "./load-config";

const CORE_PROVIDERS = [
  { provide: APP_CONFIG_TOKEN, useFactory: () => loadConfig(process.env) },
];

const EXPORTS = [APP_CONFIG_TOKEN];

@Global()
@Module({
  providers: [...CORE_PROVIDERS],
  exports: [...EXPORTS],
})
export class ConfigModule {}
