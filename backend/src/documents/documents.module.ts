import { Module } from '@nestjs/common';
import { OppositionsModule } from '../oppositions/oppositions.module.js';
import {
  DocumentsController,
  ReadingController,
} from './documents.controller.js';
import { DocumentsService } from './documents.service.js';

@Module({
  imports: [OppositionsModule],
  controllers: [ReadingController, DocumentsController],
  providers: [DocumentsService],
})
export class DocumentsModule {}
