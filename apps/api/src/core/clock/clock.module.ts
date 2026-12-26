import { SystemClock } from "@jsisques/ddd-kit/infrastructure";
import { Global, Module } from "@nestjs/common";
import { CLOCK_TOKEN } from "./clock-token.constants";

@Global()
@Module({
  providers: [{ provide: CLOCK_TOKEN, useClass: SystemClock }],
  exports: [CLOCK_TOKEN],
})
export class ClockModule {}
