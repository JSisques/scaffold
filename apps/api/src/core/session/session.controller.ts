import type { ILogger } from "@jsisques/ddd-kit/application";
import { UnauthenticatedException } from "@jsisques/ddd-kit/transport";
import { Public } from "@jsisques/nestjs-kit/auth";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  Inject,
  Post,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiNoContentResponse, ApiOkResponse } from "@nestjs/swagger";
import type { z } from "zod";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { AccessTokenResponseDto } from "./dtos/access-token.response.dto";
import { AuthorizationResponseDto } from "./dtos/authorization.response.dto";
import { signInRequestSchema } from "./dtos/sign-in.request.dto";
import { ProviderSession, type ISessionTokens } from "./provider-session";
import { type ICookieResponse, SessionCookies } from "./session-cookies";
import { WebOriginGuard } from "./web-origin.guard";

/** The session of the web app. Who calls has no access token yet. */
@Public()
@UseGuards(WebOriginGuard)
@Controller("auth")
export class SessionController {
  constructor(
    private readonly provider: ProviderSession,
    private readonly cookies: SessionCookies,
    @Inject(LOGGER) private readonly logger: ILogger,
  ) {}

  @Post("authorization")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: AuthorizationResponseDto })
  @ApiProblems(400, 403, 413, 415, 503)
  async authorization(
    @Res({ passthrough: true }) response: ICookieResponse,
  ): Promise<AuthorizationResponseDto> {
    const { url, transaction } = await this.provider.start();
    this.cookies.keepTransaction(response, transaction);
    return { url };
  }

  @Post("sign-in")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiProblems(400, 401, 403, 413, 415, 503)
  async signIn(
    @Body({ schema: signInRequestSchema })
    { code, state }: z.infer<typeof signInRequestSchema>,
    @Headers("cookie") cookie: string | undefined,
    @Res({ passthrough: true }) response: ICookieResponse,
  ): Promise<AccessTokenResponseDto> {
    const transaction = this.cookies.transaction(cookie);
    if (transaction?.state !== state) throw new UnauthenticatedException();
    const tokens = await this.provider.exchange(code, transaction);
    this.cookies.forgetTransaction(response);
    // Not the session of whoever was signed in before.
    if (!tokens.refreshToken) this.cookies.forgetRefreshToken(response);
    return this.answer(response, tokens);
  }

  @Post("refresh")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiProblems(400, 401, 403, 413, 415, 503)
  async refresh(
    @Headers("cookie") cookie: string | undefined,
    @Res({ passthrough: true }) response: ICookieResponse,
  ): Promise<AccessTokenResponseDto> {
    try {
      const token = this.cookies.refreshToken(cookie);
      if (!token) throw new UnauthenticatedException();
      return this.answer(response, await this.provider.refresh(token));
    } catch (error) {
      // With the provider down, the session stays for when it is back.
      if (error instanceof UnauthenticatedException) {
        this.cookies.forgetRefreshToken(response);
      }
      throw error;
    }
  }

  @Post("sign-out")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems(400, 403, 413, 415)
  async signOut(
    @Headers("cookie") cookie: string | undefined,
    @Res({ passthrough: true }) response: ICookieResponse,
  ): Promise<void> {
    const token = this.cookies.refreshToken(cookie);
    this.cookies.forgetRefreshToken(response);
    if (!token) return;
    try {
      await this.provider.revoke(token);
    } catch (error) {
      // The user is signed out of the app anyway.
      this.logger.log("warn", "The refresh token was not revoked", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private answer(
    response: ICookieResponse,
    { accessToken, refreshToken }: ISessionTokens,
  ): AccessTokenResponseDto {
    if (refreshToken) this.cookies.keepRefreshToken(response, refreshToken);
    return { accessToken };
  }
}
