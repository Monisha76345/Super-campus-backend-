import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { DocumentUploaderModule } from "./common/document-uploader/document-uploader.module";
import changepayConfig from "./config/changepay.config";
import databaseConfig from "./config/database.config";
import { AppConfigModule } from "./config/config.module";
import { validateEnv } from "./config/env.validation";
import jwtConfig from "./config/jwt.config";
import storageConfig from "./config/storage.config";
import { AuditContextInterceptor } from "./core/audit/audit-context.interceptor";
import { AuthModule } from "./core/auth/auth.module";
import { JwtAuthGuard } from "./core/auth/guards/jwt-auth.guard";
import { RolesGuard } from "./core/auth/guards/roles.guard";
import { AllExceptionsFilter } from "./core/common/filters/all-exceptions.filter";
import { DatabaseModule } from "./core/database/database.module";
import { MailModule } from "./core/mail/mail.module";
import { RedisModule } from "./core/redis/redis.module";
import { TenantMiddleware } from "./core/tenant/tenant.middleware";
import { TenantModule } from "./core/tenant/tenant.module";

import { OutpassModule } from "./modules/outpass/outpass.module";
import { ProjectModule } from "./modules/project/project.module";
import { ChatModule } from "./modules/chat/chat.module";
import { MarketplaceModule } from "./modules/marketplace/marketplace.module";
import { ConnectModule } from "./modules/connect/connect.module";
import { CommunityModule } from "./modules/community/community.module";
import { SportsModule } from "./modules/sports/sports.module";
import { FoodModule } from "./modules/food/food.module";
import { StoreModule } from "./modules/store/store.module";
import { NotificationModule } from "./modules/notification/notification.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: [".env.local", ".env"],
      validate: validateEnv,
      load: [databaseConfig, jwtConfig, storageConfig, changepayConfig],
    }),
    AppConfigModule,
    ScheduleModule.forRoot(),
    TenantModule,
    DatabaseModule,
    RedisModule,
    MailModule,
    AuthModule,
    DocumentUploaderModule,
    NotificationModule,
    OutpassModule,
    ProjectModule,
    ChatModule,
    MarketplaceModule,
    ConnectModule,
    CommunityModule,
    SportsModule,
    FoodModule,
    StoreModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditContextInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TenantMiddleware).forRoutes("*");
  }
}
