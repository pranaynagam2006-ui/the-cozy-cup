import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap(): Promise<void> {
  // Vercel provides PORT; API_PORT remains the local-development fallback.
  const parsedPort = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);
  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    throw new Error("API_PORT must be an integer between 1 and 65535");
  }

  const app = await NestFactory.create(AppModule, { rawBody: true });
  const allowedOrigin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
  app.enableCors({
    origin: allowedOrigin,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token"],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.setGlobalPrefix("api");
  app.enableShutdownHooks();
  await app.listen(parsedPort, "0.0.0.0");
}

void bootstrap();
