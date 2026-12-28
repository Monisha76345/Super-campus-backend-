import { forwardRef, Module, OnModuleInit } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { DocumentUploaderModule } from "src/common/document-uploader/document-uploader.module";
import tenantConfig from "src/config/tenant.config";
import { registerEntities } from "src/core/database/entities.registry";
import { NotificationModule } from "src/modules/notification/notification.module";
import { ProfileController } from "./controller/profile.controller";
import { UserController } from "./controller/user.controller";
import { CampusDirectory } from "./entity/campus-directory.model";
import { GlobalLogin } from "./entity/global-login.model";
import { ImportBatch } from "./entity/import-batch.model";
import { UserProfile } from "./entity/profile.model";
import { UserAccount } from "./entity/user.model";
import { AccountDeletionPurgeService } from "./service/account-deletion-purge.service";
import { ProfileService } from "./service/profile.service";
import { RoleSchemaService } from "./service/role-schema.service";
import { UserDataService } from "./service/user-data.service";
import { UserDirectoryService } from "./service/user-directory.service";
import { UserService } from "./service/user.service";

@Module({
  imports: [ConfigModule.forFeature(tenantConfig), DocumentUploaderModule, forwardRef(() => NotificationModule)],
  controllers: [UserController, ProfileController],
  providers: [
    UserDataService,
    UserService,
    UserDirectoryService,
    ProfileService,
    RoleSchemaService,
    AccountDeletionPurgeService,
  ],
  exports: [UserService, UserDirectoryService],
})
export class UserModule implements OnModuleInit {
  onModuleInit(): void {
    registerEntities([CampusDirectory, UserAccount, ImportBatch, GlobalLogin, UserProfile]);
  }
}
