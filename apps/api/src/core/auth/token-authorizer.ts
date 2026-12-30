import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { Injectable } from "@nestjs/common";
import { RequestGrants } from "./request-grants";

/** The permissions are those of the token of the request. */
@Injectable()
export class TokenAuthorizer implements IAuthorizer {
  constructor(private readonly grants: RequestGrants) {}

  async can(
    userId: string,
    tenantId: string | null,
    permission: string,
  ): Promise<boolean> {
    const grant = this.grants.current();
    return (
      grant?.userId === userId &&
      grant.tenantId === tenantId &&
      grant.permissions.has(permission)
    );
  }
}
