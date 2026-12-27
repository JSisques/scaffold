import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IActivityAlreadyExistsProps {
  id: string;
}

export class ActivityAlreadyExistsException extends DomainException {
  constructor(props: IActivityAlreadyExistsProps) {
    super("ACTIVITY_ALREADY_EXISTS", `Activity ${props.id} already exists`);
  }
}
