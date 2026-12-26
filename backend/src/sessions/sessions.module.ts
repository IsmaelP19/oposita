import { Module } from '@nestjs/common';
import { OppositionsModule } from '../oppositions/oppositions.module.js';
import { ProgressService } from '../progress/progress.service.js';
import { QuestionPicker } from './question-picker.js';
import { SessionsController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  imports: [OppositionsModule],
  controllers: [SessionsController],
  providers: [SessionsService, QuestionPicker, ProgressService],
  exports: [SessionsService, ProgressService],
})
export class SessionsModule {}
