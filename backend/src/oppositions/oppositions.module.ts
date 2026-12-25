import { Module } from '@nestjs/common';
import { OppositionsAdminService } from './oppositions-admin.service.js';
import {
  OppositionsAdminController,
  OppositionsController,
} from './oppositions.controller.js';
import { OppositionsService } from './oppositions.service.js';

@Module({
  controllers: [OppositionsController, OppositionsAdminController],
  providers: [OppositionsService, OppositionsAdminService],
  exports: [OppositionsService, OppositionsAdminService],
})
export class OppositionsModule {}
