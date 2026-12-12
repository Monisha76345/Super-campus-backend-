import { Global, Module } from "@nestjs/common";
import { EnvService } from "./env.service";

/**
 * Typed env helpers. Nest ConfigModule is registered in AppModule with Zod validate.
 */
@Global()
@Module({
  providers: [EnvService],
  exports: [EnvService],
})
export class AppConfigModule {}
