import "dotenv/config";
import { HttpException, HttpStatus, Logger, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { ErrorCode, HttpUserMessage } from "./core/common/http/http-messages";
import { flattenValidationErrors } from "./core/common/http/validation-errors";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  const apiPrefix = config.get<string>("API_PREFIX") ?? "api/v1";
  app.setGlobalPrefix(apiPrefix);
  app.use(cookieParser());
  app.enableCors({
    origin: config.get<string>("CORS_ORIGIN") ?? true,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      exceptionFactory: (errors) => {
        const details = flattenValidationErrors(errors);
        return new HttpException(
          {
            message: details[0]?.message ?? HttpUserMessage.VALIDATION,
            code: ErrorCode.VALIDATION_ERROR,
            details,
          },
          HttpStatus.BAD_REQUEST,
        );
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Supercampus Backend API")
    .setDescription("Campus API. One MySQL database per campus. Authorize with a Bearer token and X-Tenant-Id.")
    .setVersion("1.0")
    .addBearerAuth()
    .addApiKey({ type: "apiKey", name: "X-Tenant-Id", in: "header" }, "tenant-id")
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document);

  const port = config.get<number>("PORT") || parseInt(process.env.PORT || "3001", 10);
  await app.listen(port, "0.0.0.0");
  const logger = new Logger("Bootstrap");
  logger.log(`Application is running on: http://localhost:${port}/${apiPrefix}`);
  logger.log(`Swagger docs: http://localhost:${port}/api/docs`);
}

bootstrap().catch((err) => {
  console.error("FATAL BOOTSTRAP ERROR:", err);
  process.exit(1);
});
