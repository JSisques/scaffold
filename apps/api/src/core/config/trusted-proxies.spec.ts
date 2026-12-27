import { describe, expect, it } from "vitest";
import { resolveTrustedProxies } from "./trusted-proxies";

describe("resolveTrustedProxies", () => {
  it.each([undefined, "", "   "])("trusts none when it is %j", (value) => {
    expect(resolveTrustedProxies(value)).toEqual([]);
  });

  it.each([
    ["10.0.0.5", ["10.0.0.5"]],
    [" 10.0.0.0/8 , fd00::/8 ", ["10.0.0.0/8", "fd00::/8"]],
    ["10.0.0.5/32,::1/128", ["10.0.0.5/32", "::1/128"]],
  ])("reads %j", (value, proxies) => {
    expect(resolveTrustedProxies(value)).toEqual(proxies);
  });

  it.each([
    "true",
    "1",
    "web",
    "10.0.0.5,",
    "0.0.0.0/0",
    "10.0.0.0/33",
    "::/129",
    "10.0.0.0/",
    "10.0.0.0/8/8",
    "::10.0.0.5",
    "fe80::1%eth0",
  ])("rejects %j", (value) => {
    expect(() => resolveTrustedProxies(value)).toThrow(
      `Invalid TRUST_PROXY: "${value}", expected IP addresses or networks separated by commas`,
    );
  });
});
