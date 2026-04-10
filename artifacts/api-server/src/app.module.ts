import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { CargosModule } from './cargos/cargos.module.js';
import { ProposalsModule } from './proposals/proposals.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { UploadModule } from './upload/upload.module.js';
import { MessagesModule } from './messages/messages.module.js';
import { AssignmentsModule } from './assignments/assignments.module.js';
import { HealthModule } from './health/health.module.js';
import { FreightAnnouncementsModule } from './freight-announcements/freight-announcements.module.js';
import { RatingsModule } from './ratings/ratings.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { TransactionsModule } from './transactions/transactions.module.js';
import { FavoritesModule } from './favorites/favorites.module.js';
import { FavoriteCarriersModule } from './favorite-carriers/favorite-carriers.module.js';
import { CollaboratorsModule } from './collaborators/collaborators.module.js';
import { FreightCalculatorModule } from './freight-calculator/freight-calculator.module.js';
import { CitiesModule } from './cities/cities.module.js';
import { ReturnFreightModule } from './return-freight/return-freight.module.js';

@Module({
  imports: [
    AuthModule, CargosModule, ProposalsModule, DashboardModule, UploadModule,
    MessagesModule, AssignmentsModule, HealthModule, FreightAnnouncementsModule,
    RatingsModule, NotificationsModule, TransactionsModule, FavoritesModule,
    FavoriteCarriersModule, CollaboratorsModule, FreightCalculatorModule,
    CitiesModule, ReturnFreightModule,
  ],
})
export class AppModule {}
