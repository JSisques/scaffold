import { ApplicationException } from "@jsisques/ddd-kit/application";

export class QueueUnavailableException extends ApplicationException<
  typeof QueueUnavailableException.CODE
> {
  static readonly CODE = "QUEUE_UNAVAILABLE";

  constructor() {
    super(QueueUnavailableException.CODE, "The job could not be enqueued");
  }
}
