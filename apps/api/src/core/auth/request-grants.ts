import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "node:async_hooks";

export interface IGrant {
  userId: string;
  tenantId: string | null;
  permissions: ReadonlySet<string>;
  /** When the token expires, in milliseconds. */
  expiresAt: number;
}

/**
 * What the token of each request allows. `IAuthorizer` gets no token, and a
 * transport can open another message inside the request, so it is kept apart.
 */
@Injectable()
export class RequestGrants {
  private readonly requests = new AsyncLocalStorage<{ grant?: IGrant }>();

  /** Opens a request, with no grant yet. */
  run(next: () => void): void {
    this.requests.run({}, next);
  }

  grant(grant: IGrant): void {
    const request = this.requests.getStore();
    if (request) request.grant = grant;
  }

  current(): IGrant | undefined {
    return this.requests.getStore()?.grant;
  }

  // setup:if notes&trpc|grpc
  /** Aborts when the token expires, for what stays open after the answer. */
  expiry(): AbortSignal {
    const left = (this.current()?.expiresAt ?? Date.now()) - Date.now();
    // A longer delay would run at once.
    const delay = Math.min(Math.max(Math.ceil(left), 0), 2 ** 31 - 1);
    return AbortSignal.timeout(delay);
  }
  // setup:end
}
