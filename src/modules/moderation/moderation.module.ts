import { forwardRef, Module, OnModuleInit } from "@nestjs/common";
import { registerEntities } from "src/core/database/entities.registry";
import { TenantModule } from "src/core/tenant/tenant.module";
import { ChatModule } from "src/modules/chat/chat.module";
import { CommunityModule } from "src/modules/community/community.module";
import { ConnectModule } from "src/modules/connect/connect.module";
import { MarketplaceModule } from "src/modules/marketplace/marketplace.module";
import { NotificationModule } from "src/modules/notification/notification.module";
import { ProjectModule } from "src/modules/project/project.module";
import { UserModule } from "src/modules/user/user.module";
import { ModerationController } from "./controller/moderation.controller";
import { ModerationReport } from "./entity/moderation-report.model";
import { UserBlock } from "./entity/user-block.model";
import { ModerationDataService } from "./service/moderation-data.service";
import { ModerationPolicyService } from "./service/moderation-policy.service";
import { ModerationService } from "./service/moderation.service";

@Module({
  imports: [
    TenantModule,
    UserModule,
    NotificationModule,
    forwardRef(() => CommunityModule),
    forwardRef(() => ChatModule),
    forwardRef(() => ConnectModule),
    forwardRef(() => MarketplaceModule),
    forwardRef(() => ProjectModule),
  ],
  controllers: [ModerationController],
  providers: [ModerationDataService, ModerationPolicyService, ModerationService],
  exports: [ModerationService, ModerationPolicyService],
})
export class ModerationModule implements OnModuleInit {
  onModuleInit(): void {
    registerEntities([ModerationReport, UserBlock]);
  }
}
