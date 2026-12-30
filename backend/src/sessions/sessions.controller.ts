import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser, type CurrentUserData } from '../auth/auth.decorators.js';
import {
  AnswerDto,
  CreateSessionDto,
  ListSessionsQuery,
  MistakeReasonDto,
} from './sessions.dto.js';
import { SessionsService } from './sessions.service.js';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Post()
  create(@CurrentUser() user: CurrentUserData, @Body() dto: CreateSessionDto) {
    return this.sessions.create(user, dto);
  }

  @Get()
  list(
    @CurrentUser() user: CurrentUserData,
    @Query() query: ListSessionsQuery,
  ) {
    return this.sessions.list(user, query);
  }

  @Get(':id')
  detail(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sessions.detail(user.id, id);
  }

  @Put(':id/questions/:questionId/answer')
  answer(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: AnswerDto,
  ) {
    return this.sessions.answer(user.id, id, questionId, dto);
  }

  @Put(':id/questions/:questionId/mistake-reason')
  @HttpCode(204)
  setMistakeReason(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() { reason }: MistakeReasonDto,
  ) {
    return this.sessions.setMistakeReason(user.id, id, questionId, reason);
  }

  @Post(':id/finish')
  @HttpCode(200)
  finish(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sessions.finish(user.id, id);
  }

  @Post(':id/abandon')
  @HttpCode(204)
  abandon(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sessions.abandon(user.id, id);
  }
}
