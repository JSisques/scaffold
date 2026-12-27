import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IHeartbeatAlreadyExistsProps {
  id: string;
}

export class HeartbeatAlreadyExistsException extends DomainException {
  constructor(props: IHeartbeatAlreadyExistsProps) {
    super("HEARTBEAT_ALREADY_EXISTS", `Heartbeat ${props.id} already exists`);
  }
}
