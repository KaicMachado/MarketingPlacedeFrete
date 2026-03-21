import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { CargosModule } from './cargos/cargos.module.js';
import { ProposalsModule } from './proposals/proposals.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { UploadModule } from './upload/upload.module.js';

@Module({
  imports: [AuthModule, CargosModule, ProposalsModule, DashboardModule, UploadModule],
})
export class AppModule {}
