import { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import { Global, Module } from "@nestjs/common";

/** Each context injects the registry in its module and registers its codes. */
@Global()
@Module({
  providers: [
    {
      provide: ErrorStatusRegistry,
      useFactory: () => new ErrorStatusRegistry(),
    },
  ],
  exports: [ErrorStatusRegistry],
})
export class ErrorsModule {}
