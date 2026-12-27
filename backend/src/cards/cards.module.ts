import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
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
import { OppositionsModule } from '../oppositions/oppositions.module.js';
import { ReportQuestionDto } from '../questions/questions.dto.js';
import { CardsAdminService } from './cards-admin.service.js';
import {
  AnswerCardDto,
  ImportCardsDto,
  ListCardsQuery,
  SaveCardDto,
  StudyCardsQuery,
} from './cards.dto.js';
import { CardsService } from './cards.service.js';

@Controller()
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Get('oppositions/:id/cards')
  summary(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cards.summary(user, id);
  }

  @Get('oppositions/:id/cards/all')
  list(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cards.list(user, id);
  }

  @Get('oppositions/:id/cards/study')
  choose(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StudyCardsQuery,
  ) {
    return this.cards.choose(user, id, query);
  }

  @Post('cards/:id/answers')
  @HttpCode(204)
  answer(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { known }: AnswerCardDto,
  ) {
    return this.cards.answer(user, id, known);
  }

  @Put('cards/:id/report')
  @HttpCode(204)
  report(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { note }: ReportQuestionDto,
  ) {
    return this.cards.report(user, id, note ?? null);
  }

  @Delete('cards/:id/report')
  @HttpCode(204)
  withdrawReport(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cards.withdrawReport(user.id, id);
  }
}

@AdminOnly()
@Controller('admin/cards')
export class CardsAdminController {
  constructor(private readonly cards: CardsAdminService) {}

  @Get()
  list(@Query() query: ListCardsQuery) {
    return this.cards.list(query);
  }

  @Post()
  create(@Body() dto: SaveCardDto) {
    return this.cards.create(dto);
  }

  @Post('import')
  @HttpCode(200)
  import(@Body() dto: ImportCardsDto) {
    return this.cards.import(dto);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveCardDto) {
    return this.cards.update(id, dto);
  }

  @Post(':id/resolve-reports')
  @HttpCode(204)
  resolveReports(@Param('id', ParseUUIDPipe) id: string) {
    return this.cards.resolveReports(id);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id', ParseUUIDPipe) id: string) {
    return this.cards.delete(id);
  }
}

@Module({
  imports: [OppositionsModule],
  controllers: [CardsController, CardsAdminController],
  providers: [CardsService, CardsAdminService],
  exports: [CardsService],
})
export class CardsModule {}
