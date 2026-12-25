import { Body, Controller, HttpCode, Module, Post } from '@nestjs/common';
import { AdminOnly } from '../auth/auth.decorators.js';
import { CommitImportDto, PreviewImportDto } from './import.dto.js';
import { ImportService } from './import.service.js';

@AdminOnly()
@Controller('admin/imports')
export class ImportController {
  constructor(private readonly imports: ImportService) {}

  @Post('preview')
  @HttpCode(200)
  preview(@Body() dto: PreviewImportDto) {
    return this.imports.preview(dto.oppositionId, dto.file);
  }

  @Post()
  @HttpCode(200)
  commit(@Body() dto: CommitImportDto) {
    return this.imports.commit(dto.oppositionId, dto.file, dto.skipInvalid);
  }
}

@Module({
  controllers: [ImportController],
  providers: [ImportService],
  exports: [ImportService],
})
export class ImportModule {}
