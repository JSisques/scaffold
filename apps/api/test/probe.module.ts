// Routes only for the tests: what they check does not depend on a context.
import { currentExecutionContext } from "@jsisques/ddd-kit/application";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { Controller, Get, Module, Post, VERSION_NEUTRAL } from "@nestjs/common";

@Controller({ path: "probe", version: VERSION_NEUTRAL })
class ProbeController {
  @Get()
  @RequirePermissions("probe.read")
  read() {
    const { userId, tenantId } = currentExecutionContext()!;
    return { userId, tenantId };
  }

  @Post()
  @RequirePermissions("probe.write")
  write() {
    return {};
  }
}

const REST_CONTROLLERS = [ProbeController];

@Module({
  controllers: [...REST_CONTROLLERS],
})
export class ProbeModule {}
