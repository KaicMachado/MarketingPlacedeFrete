import { Module } from '@nestjs/common';
import { CollaboratorsService } from './collaborators.service.js';
import { CollaboratorsController } from './collaborators.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [CollaboratorsController],
  providers: [CollaboratorsService],
})
export class CollaboratorsModule {}
