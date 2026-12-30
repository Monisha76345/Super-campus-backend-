import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { DocumentUploaderModule } from "./common/document-uploader/document-uploader.module";
import appConfig from "./config/app.config";
import changepayConfig from "./config/changepay.config";
import databaseConfig from "./config/database.config";
import jwtConfig from "./config/jwt.config";
import oauthConfig from "./config/oauth.config";
import storageConfig from "./config/storage.config";
import { AuditContextInterceptor } from "./core/audit/audit-context.interceptor";
import { AuthModule } from "./core/auth/auth.module";
import { JwtAuthGuard } from "./core/auth/guards/jwt-auth.guard";
import { RolesGuard } from "./core/auth/guards/roles.guard";
import { CorrelationIdMiddleware } from "./core/common/http/correlation-id.middleware";
import { GlobalExceptionFilter } from "./core/common/http/global-exception.filter";
import { RequestLoggingInterceptor } from "./core/common/http/request-logging.interceptor";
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
import { ModerationModule } from "./modules/moderation/moderation.module";
import { StoreModule } from "./modules/store/store.module";
import { NotificationModule } from "./modules/notification/notification.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env.local", ".env"],
      load: [appConfig, databaseConfig, jwtConfig, oauthConfig, storageConfig, changepayConfig],
    }),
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
    ModerationModule,
    SportsModule,
    FoodModule,
    StoreModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: RequestLoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditContextInterceptor },
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware, TenantMiddleware).forRoutes("*");
  }
}
