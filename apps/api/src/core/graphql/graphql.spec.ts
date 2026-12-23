import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { GraphQLError } from "graphql";
import { ErrorsModule } from "../errors/errors.module";
import { formatGraphQLError } from "./format-graphql-error";
import { GraphqlModule } from "./graphql.module";

describe("GraphqlModule", () => {
  it("boots with no resolvers, as when the example is removed", async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ErrorsModule, GraphqlModule],
    }).compile();
    const app = moduleRef.createNestApplication();

    await expect(app.init()).resolves.toBeDefined();
    await app.close();
  });

  const registry = new ErrorStatusRegistry();
  const wrap = (originalError: Error) =>
    new GraphQLError(originalError.message, {
      originalError,
      path: ["notes"],
    });

  it("maps a kit exception and does not log it", () => {
    const log = jest.spyOn(Logger.prototype, "error");
    const error = wrap(new InvalidRequestException([]));

    expect(formatGraphQLError({ message: "x" }, error, registry)).toMatchObject(
      {
        path: ["notes"],
        extensions: { code: "INVALID_REQUEST", status: 400 },
      },
    );
    expect(log).not.toHaveBeenCalled();
  });

  it("hides and logs an internal error", () => {
    const log = jest
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => undefined);

    const result = formatGraphQLError(
      { message: "password=secret" },
      wrap(new Error("password=secret")),
      registry,
    );

    expect(JSON.stringify(result)).not.toContain("secret");
    expect(result.extensions).toEqual({ code: "INTERNAL_ERROR", status: 500 });
    expect(log).toHaveBeenCalledWith(
      "GraphQL operation failed",
      expect.stringContaining("password=secret"),
    );
  });

  it("keeps what Apollo and graphql-js raise themselves", () => {
    const formatted = { message: "Syntax Error", extensions: { code: "X" } };

    expect(
      formatGraphQLError(formatted, new GraphQLError("Syntax Error"), registry),
    ).toBe(formatted);
  });
});
