import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { ENV, type Env } from '../config/env.js';
import {
  CurrentUser,
  Public,
  type AuthenticatedRequest,
  type CurrentUserData,
} from './auth.decorators.js';
import {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  UpdateProfileDto,
} from './auth.dto.js';
import { SESSION_COOKIE } from './auth.guard.js';
import { AuthService, type LoginResult } from './auth.service.js';

const PASSWORD_ATTEMPTS = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Get('config')
  config() {
    const { allowRegistration, fixedUser } = this.env;
    return {
      registrationEnabled: allowRegistration && !fixedUser,
      /** Null when the app asks for email and password. */
      fixedUser: fixedUser?.kind ?? null,
    };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle(PASSWORD_ATTEMPTS)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CurrentUserData> {
    return this.setCookie(await this.auth.login(dto), request, response);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle(PASSWORD_ATTEMPTS)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CurrentUserData> {
    return this.setCookie(await this.auth.register(dto), request, response);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = (request.cookies as Record<string, unknown>)[SESSION_COOKIE];
    if (typeof token === 'string') await this.auth.logout(token);
    response.clearCookie(SESSION_COOKIE, this.cookieOptions(request));
  }

  @Get('me')
  me(@CurrentUser() user: CurrentUserData): CurrentUserData {
    return user;
  }

  @Patch('me')
  updateProfile(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpdateProfileDto,
  ): Promise<CurrentUserData> {
    return this.auth.updateProfile(user, dto);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle(PASSWORD_ATTEMPTS)
  @Post('change-password')
  @HttpCode(204)
  changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    return this.auth.changePassword(
      request.user.id,
      request.authSessionId,
      dto,
    );
  }

  private setCookie(
    result: LoginResult,
    request: Request,
    response: Response,
  ): CurrentUserData {
    response.cookie(SESSION_COOKIE, result.token, {
      ...this.cookieOptions(request),
      expires: result.expiresAt,
    });
    return result.user;
  }

  /**
   * `secure` follows the protocol the browser used, which the proxy reports in
   * X-Forwarded-Proto, so the app also works over plain HTTP on a local network.
   */
  private cookieOptions(request: Request): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'strict',
      secure: request.secure,
      path: '/',
    };
  }
}
