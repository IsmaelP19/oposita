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
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  AdminOnly,
  CurrentUser,
  type CurrentUserData,
} from '../auth/auth.decorators.js';
import { SaveDocumentDto, UploadQuery } from './documents.dto.js';
import { DocumentsService } from './documents.service.js';
import { readBody } from './read-body.js';

@Controller('documents')
export class ReadingController {
  constructor(private readonly documents: DocumentsService) {}

  @Get(':id')
  read(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documents.read(user, id);
  }
}

@AdminOnly()
@Controller('admin')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  /** The body is the file itself, sent as application/octet-stream. */
  @Post('topics/:id/documents')
  async upload(
    @Param('id', ParseUUIDPipe) topicId: string,
    @Query() query: UploadQuery,
    @Req() request: Request,
  ) {
    return this.documents.create(topicId, query, await readBody(request));
  }

  @Get('documents/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.documents.detail(id);
  }

  @Put('documents/:id')
  @HttpCode(204)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveDocumentDto) {
    return this.documents.update(id, dto.markdown);
  }

  /** Its questions stay in the bank. */
  @Delete('documents/:id')
  @HttpCode(204)
  delete(@Param('id', ParseUUIDPipe) id: string) {
    return this.documents.delete(id);
  }
}
