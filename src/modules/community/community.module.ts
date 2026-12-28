import { forwardRef, Module, OnModuleInit } from "@nestjs/common";
import { registerEntities } from "src/core/database/entities.registry";
import { TenantModule } from "src/core/tenant/tenant.module";
import { ChatModule } from "src/modules/chat/chat.module";
import { ConnectModule } from "src/modules/connect/connect.module";
import { ModerationModule } from "src/modules/moderation/moderation.module";
import { NotificationModule } from "src/modules/notification/notification.module";
import { UserModule } from "src/modules/user/user.module";
import { CommunityStoryController } from "./controller/community-story.controller";
import { CommunityController } from "./controller/community.controller";
import { CommunityPost } from "./entity/community-post.model";
import { CommunityStoryView } from "./entity/community-story-view.model";
import { CommunityStory } from "./entity/community-story.model";
import { CommunityStoryDataService } from "./service/community-story-data.service";
import { CommunityStoryService } from "./service/community-story.service";
import { CommunityDataService } from "./service/community-data.service";
import { CommunityService } from "./service/community.service";

@Module({
  imports: [
    TenantModule,
    ConnectModule,
    UserModule,
    ChatModule,
    NotificationModule,
    forwardRef(() => ModerationModule),
  ],
  controllers: [CommunityController, CommunityStoryController],
  providers: [CommunityService, CommunityDataService, CommunityStoryService, CommunityStoryDataService],
  exports: [CommunityService, CommunityStoryService],
})
export class CommunityModule implements OnModuleInit {
  onModuleInit(): void {
    registerEntities([CommunityPost, CommunityStory, CommunityStoryView]);
  }
}
