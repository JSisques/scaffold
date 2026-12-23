import { SystemClock } from "@jsisques/ddd-kit/infrastructure";
import { Global, Module } from "@nestjs/common";
import { CLOCK } from "./clock.constants";

@Global()
@Module({
  providers: [{ provide: CLOCK, useClass: SystemClock }],
  exports: [CLOCK],
})
export class ClockModule {}
