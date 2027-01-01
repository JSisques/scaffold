import { SetupError } from "./error.ts";

export const APPS = ["api", "worker", "web"] as const;
export const TRANSPORTS = ["rest", "graphql", "mcp", "trpc", "grpc"] as const;
export const WEB_CLIENTS = ["rest", "trpc", "graphql"] as const;
/** What is asked with a yes or a no. */
export const EXTRAS = [
  "notes",
  "heartbeat",
  "jobs",
  "events",
  "kubernetes",
  "setup",
] as const;

export type App = (typeof APPS)[number];
export type Transport = (typeof TRANSPORTS)[number];
export type WebClient = (typeof WEB_CLIENTS)[number];
export type Extra = (typeof EXTRAS)[number];

/** What can be removed, by the name that the marks and the lists use. */
export type Part = App | Transport | Extra | `web-${WebClient}`;

/**
 * Names that depend on the parts:
 *
 * - `versioned`: something is under `/v1`, also the session of the web app.
 * - `redis`, `api-redis`: something uses it, or the api does.
 * - `contracts`: the api and the worker, or the clients of gRPC, share something.
 * - `template`: only true here, never in a project.
 */
type Derived = "versioned" | "redis" | "api-redis" | "contracts" | "template";

export type Has = (name: string) => boolean;

/** What is kept, asked with the name of a part. An unknown name is an error. */
export function hasOf(parts: ReadonlySet<Part>): Has {
  const has = (part: Part) => parts.has(part);
  const derived: Record<Derived, boolean> = {
    versioned: has("rest") || has("web"),
    redis: has("worker") || has("jobs") || has("events"),
    "api-redis": has("jobs") || has("events"),
    contracts: has("jobs") || has("grpc"),
    template: false,
  };
  const known = new Set<string>([
    ...APPS,
    ...TRANSPORTS,
    ...EXTRAS,
    ...WEB_CLIENTS.map((client) => `web-${client}`),
  ]);
  return (name) => {
    if (Object.hasOwn(derived, name)) return derived[name as Derived];
    if (!known.has(name)) throw new SetupError(`Unknown part "${name}"`);
    return parts.has(name as Part);
  };
}

/** `a|b`, `a&b` and `!a`. `&` goes before `|`. */
export const evaluate = (expression: string, has: Has): boolean =>
  // Every name is read, so that a wrong one is always found.
  expression
    .split("|")
    .map((any) =>
      any
        .split("&")
        .map((name) => has(name.replace("!", "")) !== name.startsWith("!"))
        .every(Boolean),
    )
    .some(Boolean);
