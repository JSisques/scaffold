import { Global, Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { COMMAND_BUS } from "./command-bus.constants";
import { EVENT_BUS } from "./event-bus.constants";
import { NestCommandBus } from "./nest-command-bus";
import { NestEventBus } from "./nest-event-bus";
import { NestQueryBus } from "./nest-query-bus";
import { QUERY_BUS } from "./query-bus.constants";

@Global()
@Module({
  imports: [CqrsModule.forRoot()],
  providers: [
    { provide: COMMAND_BUS, useClass: NestCommandBus },
    { provide: QUERY_BUS, useClass: NestQueryBus },
    { provide: EVENT_BUS, useClass: NestEventBus },
  ],
  exports: [COMMAND_BUS, QUERY_BUS, EVENT_BUS],
})
export class BusesModule {}
