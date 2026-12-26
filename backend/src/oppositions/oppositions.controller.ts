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
} from '@nestjs/common';
import {
  AdminOnly,
  CurrentUser,
  type CurrentUserData,
} from '../auth/auth.decorators.js';
import {
  SaveExamConfigurationDto,
  SaveOppositionDto,
  SaveTopicDto,
} from './oppositions-admin.dto.js';
import { OppositionsAdminService } from './oppositions-admin.service.js';
import { OppositionsService } from './oppositions.service.js';

@Controller('oppositions')
export class OppositionsController {
  constructor(private readonly oppositions: OppositionsService) {}

  @Get()
  list(@CurrentUser() user: CurrentUserData) {
    return this.oppositions.list(user);
  }
}

@AdminOnly()
@Controller('admin')
export class OppositionsAdminController {
  constructor(private readonly admin: OppositionsAdminService) {}

  @Get('oppositions')
  list() {
    return this.admin.list();
  }

  @Get('oppositions/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.detail(id);
  }

  @Get('oppositions/:id/coverage')
  coverage(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.coverage(id);
  }

  @Post('oppositions')
  create(@Body() dto: SaveOppositionDto) {
    return this.admin.create(dto);
  }

  @Put('oppositions/:id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveOppositionDto,
  ) {
    return this.admin.update(id, dto);
  }

  @Post('oppositions/:id/topics')
  createTopic(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveTopicDto,
  ) {
    return this.admin.createTopic(id, dto);
  }

  @Put('topics/:id')
  updateTopic(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveTopicDto,
  ) {
    return this.admin.updateTopic(id, dto);
  }

  @Delete('topics/:id')
  @HttpCode(204)
  deleteTopic(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deleteTopic(id);
  }

  @Post('oppositions/:id/exams')
  createExam(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveExamConfigurationDto,
  ) {
    return this.admin.createExam(id, dto);
  }

  @Put('exams/:id')
  updateExam(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveExamConfigurationDto,
  ) {
    return this.admin.updateExam(id, dto);
  }

  @Delete('exams/:id')
  @HttpCode(204)
  deleteExam(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deleteExam(id);
  }
}
