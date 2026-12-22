import { Test, type TestingModule } from "@nestjs/testing";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";

describe("AppController", () => {
  let app: TestingModule;

  beforeAll(async () => {
    app = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();
  });

  it('GET / should return the health message "API is healthy"', () => {
    const appController = app.get<AppController>(AppController);
    expect(appController.getHealth()).toBe("API is healthy");
  });
});
