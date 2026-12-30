import { describe, expect, it } from "vitest";
import { loadAuthConfig } from "./auth-config";

const env = {
  AUTH_ISSUER: "https://idp.example/realms/app/",
  AUTH_AUDIENCE: "api",
};

describe("loadAuthConfig", () => {
  it("reads the provider, with the default claims", () => {
    expect(loadAuthConfig(env)).toEqual({
      issuer: "https://idp.example/realms/app/",
      audience: "api",
      permissionsClaim: "scope",
      tenantClaim: "tenant_id",
    });
  });

  it("reads the claims", () => {
    expect(
      loadAuthConfig({
        ...env,
        AUTH_PERMISSIONS_CLAIM: " realm_access.roles ",
        AUTH_TENANT_CLAIM: "org",
      }),
    ).toMatchObject({
      permissionsClaim: "realm_access.roles",
      tenantClaim: "org",
    });
  });

  it.each(["AUTH_ISSUER", "AUTH_AUDIENCE"])("needs %s", (name) => {
    expect(() => loadAuthConfig({ ...env, [name]: " " })).toThrow(
      `Missing ${name}`,
    );
  });

  it.each([
    "http://localhost:8080",
    "http://127.0.0.1:8080/default",
    "http://[::1]:8080",
  ])("accepts the loopback issuer %s", (issuer) => {
    expect(loadAuthConfig({ ...env, AUTH_ISSUER: issuer }).issuer).toBe(issuer);
  });

  it.each([
    "idp.example",
    "http://idp.example",
    "http://localhost.idp.example",
    "http://127.idp.example",
    "ftp://localhost",
    "https://idp.example?a=1",
    "https://idp.example#a",
    "https://user:password@idp.example",
  ])("rejects the issuer %s", (issuer) => {
    expect(() => loadAuthConfig({ ...env, AUTH_ISSUER: issuer })).toThrow(
      "Invalid AUTH_ISSUER: expected an https:// URL",
    );
  });
});
