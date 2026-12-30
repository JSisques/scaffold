import { SystemClock } from "@jsisques/ddd-kit/infrastructure";
import { Global, Module } from "@nestjs/common";
import { CLOCK_TOKEN } from "./clock-token.constants";

const CORE_PROVIDERS = [{ provide: CLOCK_TOKEN, useClass: SystemClock }];

const EXPORTS = [CLOCK_TOKEN];

@Global()
@Module({
  providers: [...CORE_PROVIDERS],
  exports: [...EXPORTS],
})
export class ClockModule {}
