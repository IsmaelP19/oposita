import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser, type CurrentUserData } from '../auth/auth.decorators.js';
import { CardsModule } from '../cards/cards.module.js';
import { OppositionsModule } from '../oppositions/oppositions.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { ListMyQuestionsQuery, SaveExamDateDto } from './stats.dto.js';
import { StatsService } from './stats.service.js';

@Controller()
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('oppositions/:id/study')
  study(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stats.study(user, id);
  }

  @Get('oppositions/:id/dashboard')
  dashboard(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stats.dashboard(user, id);
  }

  @Get('oppositions/:id/statistics')
  statistics(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stats.statistics(user, id);
  }

  @Get('oppositions/:id/my-questions')
  myQuestions(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListMyQuestionsQuery,
  ) {
    return this.stats.myQuestions(user, id, query);
  }

  @Get('topics/:id')
  topic(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stats.topic(user, id);
  }

  @Put('oppositions/:id/exam-date')
  @HttpCode(204)
  saveExamDate(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { examOn, isEstimated }: SaveExamDateDto,
  ) {
    return this.stats.setExamDate(user, id, {
      examOn: new Date(examOn),
      isEstimated,
    });
  }

  @Delete('oppositions/:id/exam-date')
  @HttpCode(204)
  removeExamDate(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stats.setExamDate(user, id, null);
  }

  @Delete('oppositions/:id/progress')
  @HttpCode(204)
  resetProgress(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stats.resetProgress(user, id);
  }

  @Put('bookmarks/:questionId')
  @HttpCode(204)
  addBookmark(
    @CurrentUser() user: CurrentUserData,
    @Param('questionId', ParseUUIDPipe) questionId: string,
  ) {
    return this.stats.setBookmark(user, questionId, true);
  }

  @Delete('bookmarks/:questionId')
  @HttpCode(204)
  removeBookmark(
    @CurrentUser() user: CurrentUserData,
    @Param('questionId', ParseUUIDPipe) questionId: string,
  ) {
    return this.stats.setBookmark(user, questionId, false);
  }
}

@Module({
  imports: [CardsModule, OppositionsModule, SessionsModule],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
