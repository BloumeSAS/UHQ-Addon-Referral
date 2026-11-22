import { Module } from '@nestjs/common';
import { PanelAuthService } from '../auth/panel-auth.service';
import { PanelMailClient } from './mail.client';
import { OrdersClient } from './orders.client';
import { ReferralController } from './referral.controller';
import { ReferralService } from './referral.service';
import { StoreService } from './store.service';
import { WalletClient } from './wallet.client';

@Module({
  providers: [StoreService, PanelAuthService, PanelMailClient, OrdersClient, WalletClient, ReferralService],
  controllers: [ReferralController],
  exports: [StoreService, PanelAuthService],
})
export class ReferralModule {}
