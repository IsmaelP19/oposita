import { Module } from '@nestjs/common';
import {
  QuestionReportsController,
  QuestionsController,
} from './questions.controller.js';
import { QuestionsService } from './questions.service.js';

@Module({
  controllers: [QuestionsController, QuestionReportsController],
  providers: [QuestionsService],
})
export class QuestionsModule {}
