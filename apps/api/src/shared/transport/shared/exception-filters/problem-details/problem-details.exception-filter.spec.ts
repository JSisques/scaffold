import { DomainException } from "@jsisques/ddd-kit/domain";
import { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import type { ServerResponse } from "node:http";
import {
  type ArgumentsHost,
  Body,
  ConflictException,
  Controller,
  Get,
  type INestApplication,
  Logger,
  Post,
  Res,
  ServiceUnavailableException,
} from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { ProblemDetailsExceptionFilter } from "./problem-details.exception-filter";

class NoteGoneException extends DomainException<"NOTE_GONE"> {
  constructor() {
    super("NOTE_GONE", "the note is gone");
  }
}

@Controller("boom")
class BoomController {
  @Get("domain")
  domain(): never {
    throw new NoteGoneException();
  }

  @Get("http")
  http(): never {
    throw new ConflictException("already there");
  }

  @Get("http-5xx")
  unavailable(): never {
    throw new ServiceUnavailableException("db host 10.0.0.1 down");
  }

  @Get("unknown")
  unknown(): never {
    throw Object.assign(new Error("password=secret"), { statusCode: 404 });
  }

  @Get("started")
  started(@Res() response: ServerResponse): never {
    response.write("partial");
    throw new Error("late");
  }

  @Post("body")
  body(@Body() body: unknown): unknown {
    return body;
  }
}

describe("ProblemDetailsExceptionFilter", () => {
  let app: INestApplication;
  let log: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BoomController],
      providers: [
        {
          provide: ErrorStatusRegistry,
          useValue: new ErrorStatusRegistry({ NOTE_GONE: 410 }),
        },
        { provide: APP_FILTER, useClass: ProblemDetailsExceptionFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    log = jest
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const problem = (status: number, title: string, code: string) => ({
    type: "about:blank",
    title,
    status,
    code,
  });

  it.each([
    [
      "/boom/domain?x=1",
      {
        ...problem(410, "Gone", "NOTE_GONE"),
        detail: "the note is gone",
        instance: "/boom/domain",
      },
    ],
    [
      "/boom/http",
      {
        ...problem(409, "Conflict", "CONFLICT"),
        detail: "already there",
        instance: "/boom/http",
      },
    ],
    [
      "/nowhere",
      {
        ...problem(404, "Not Found", "NOT_FOUND"),
        detail: "Cannot GET /nowhere",
        instance: "/nowhere",
      },
    ],
  ])("answers %s as problem details without logging", async (path, body) => {
    const response = await request(app.getHttpServer()).get(path);

    expect(response.status).toBe(body.status);
    expect(response.headers["content-type"]).toBe("application/problem+json");
    expect(response.body).toEqual(body);
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ["/boom/unknown", 500, "Internal Server Error", "INTERNAL_ERROR"],
    ["/boom/http-5xx", 503, "Service Unavailable", "SERVICE_UNAVAILABLE"],
  ])("hides and logs the cause of %s", async (path, status, title, code) => {
    const response = await request(app.getHttpServer()).get(path);

    expect(response.status).toBe(status);
    expect(response.body).toEqual({
      ...problem(status, title, code),
      detail: "An unexpected error occurred.",
      instance: path,
    });
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("keeps the status of a body-parser error", async () => {
    const response = await request(app.getHttpServer())
      .post("/boom/body")
      .set("content-type", "application/json")
      .send(JSON.stringify({ a: "x".repeat(200_000) }));

    expect(response.status).toBe(413);
    expect(response.headers["content-type"]).toBe("application/problem+json");
    expect(response.body.status).toBe(413);
  });

  it("answers 400 problem details on malformed JSON", async () => {
    const response = await request(app.getHttpServer())
      .post("/boom/body")
      .set("content-type", "application/json")
      .send("{");

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toBe("application/problem+json");
  });

  it("ends a response that already started and logs the cause", async () => {
    const response = await request(app.getHttpServer()).get("/boom/started");

    expect(response.status).toBe(200);
    expect(response.text).toBe("partial");
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("lets GraphQL errors pass through", () => {
    const filter = new ProblemDetailsExceptionFilter(new ErrorStatusRegistry());
    const error = new Error("graphql");
    const host = { getType: () => "graphql" } as unknown as ArgumentsHost;

    expect(() => filter.catch(error, host)).toThrow(error);
  });
});
