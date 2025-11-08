import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import { patchNestJsSwagger, applyFormats } from "nestjs-typebox";

import { version } from "../version.json";

import { AppModule } from "./app.module";
import { startInstrumentation } from "./langfuse/instrumentation";
import { environmentValidation } from "./utils/environment-validation";
import { exportSchemaToFile } from "./utils/save-swagger-to-file";
import { setupValidation } from "./utils/setup-validation";

patchNestJsSwagger();
applyFormats();

async function setupSentry() {
  if (!process.env.SENTRY_DSN) {
    return;
  }

  const Sentry = await import("@sentry/node");
  const { nodeProfilingIntegration } = await import("@sentry/profiling-node");

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    integrations: [nodeProfilingIntegration()],
    tracesSampleRate: 1.0,
    profilesSampleRate: 1.0,
    environment: environmentValidation(String(process.env.NODE_ENV)),
  });

  Sentry.setTags({
    version,
  });
}

async function bootstrap() {
  startInstrumentation();
  await setupSentry();

  const app = await NestFactory.create(AppModule, {
    rawBody: true,
  });

  setupValidation();

  app.use(cookieParser());
  app.setGlobalPrefix("api");
  app.enableCors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  });

  const config = new DocumentBuilder()
    .setTitle("Guidebook API")
    .setDescription("Example usage of Swagger with Typebox")
    .setVersion("1.0")
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api", app, document);
  exportSchemaToFile(document);

  await app.listen(3000);
}
bootstrap();
