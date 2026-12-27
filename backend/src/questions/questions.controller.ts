import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  AdminOnly,
  CurrentUser,
  type CurrentUserData,
} from '../auth/auth.decorators.js';
import {
  DeleteQuestionsDto,
  ListQuestionsQuery,
  ReportQuestionDto,
  SaveQuestionDto,
} from './questions.dto.js';
import { QuestionsService } from './questions.service.js';

@AdminOnly()
@Controller('admin/questions')
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  list(@Query() query: ListQuestionsQuery) {
    return this.questions.list(query);
  }

  /** Every question that matches the filters, whatever the page. */
  @Get('ids')
  ids(@Query() query: ListQuestionsQuery) {
    return this.questions.ids(query);
  }

  @Post('delete')
  @HttpCode(200)
  deleteMany(@Body() { oppositionId, ids }: DeleteQuestionsDto) {
    return this.questions.deleteMany(oppositionId, ids);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.questions.detail(id);
  }

  @Post()
  create(@Body() dto: SaveQuestionDto) {
    return this.questions.create(dto);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveQuestionDto) {
    return this.questions.update(id, dto);
  }

  /** Takes the question out of new tests without losing its statistics. */
  @Post(':id/deactivate')
  @HttpCode(204)
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.questions.deactivate(id);
  }

  @Post(':id/resolve-reports')
  @HttpCode(204)
  resolveReports(@Param('id', ParseUUIDPipe) id: string) {
    return this.questions.resolveReports(id);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id', ParseUUIDPipe) id: string) {
    return this.questions.delete(id);
  }
}

/** For whoever studies. It tells nothing about the question. */
@Controller('questions/:id/report')
export class QuestionReportsController {
  constructor(private readonly questions: QuestionsService) {}

  @Put()
  @HttpCode(204)
  async report(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { note }: ReportQuestionDto,
  ) {
    await this.questions.report(user.id, id, note ?? null);
  }

  @Delete()
  @HttpCode(204)
  withdraw(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.questions.withdrawReport(user.id, id);
  }
}
