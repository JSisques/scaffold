import { describe, expect, it } from "vitest";
import { loadSessionConfig } from "./session-config";

const env = {
  AUTH_CLIENT_ID: "web",
  AUTH_CLIENT_SECRET: "hunter2",
  AUTH_REDIRECT_URI: "https://app.example/auth/callback",
};

describe("loadSessionConfig", () => {
  it("reads the client, with the default scope", () => {
    expect(loadSessionConfig(env)).toEqual({
      clientId: "web",
      clientSecret: "hunter2",
      redirectUri: "https://app.example/auth/callback",
      scope: "openid offline_access",
    });
  });

  it("reads the scope", () => {
    expect(
      loadSessionConfig({ ...env, AUTH_SCOPE: "openid profile" }).scope,
    ).toBe("openid profile");
  });

  // The cookies and the provider read it as text.
  it("writes the redirect URI in its normal form", () => {
    expect(
      loadSessionConfig({
        ...env,
        AUTH_REDIRECT_URI: "HTTPS://App.example:443/auth/callback",
      }).redirectUri,
    ).toBe("https://app.example/auth/callback");
  });

  it.each(["AUTH_CLIENT_ID", "AUTH_CLIENT_SECRET", "AUTH_REDIRECT_URI"])(
    "needs %s",
    (name) => {
      expect(() => loadSessionConfig({ ...env, [name]: " " })).toThrow(
        `Missing ${name}`,
      );
    },
  );

  it.each([
    "/auth/callback",
    "ftp://app.example/auth/callback",
    "https://app.example/auth/callback?a=1",
    "https://app.example/auth/callback#a",
  ])("rejects the redirect URI %s", (uri) => {
    expect(() => loadSessionConfig({ ...env, AUTH_REDIRECT_URI: uri })).toThrow(
      "Invalid AUTH_REDIRECT_URI: expected an http:// or https:// URL",
    );
  });

  it("needs openid in the scope, for the sign in to have an ID token", () => {
    expect(() =>
      loadSessionConfig({ ...env, AUTH_SCOPE: "offline_access" }),
    ).toThrow("Invalid AUTH_SCOPE: expected a list with openid");
  });
});
