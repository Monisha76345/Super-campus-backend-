import { registerAs } from "@nestjs/config";

const DEFAULT_PORT = 3001;
const DEFAULT_API_PREFIX = "api/v1";

export default registerAs("app", () => ({
  port: parseInt(process.env.PORT ?? String(DEFAULT_PORT), 10),
  apiPrefix: process.env.API_PREFIX ?? DEFAULT_API_PREFIX,
  corsOrigin: process.env.CORS_ORIGIN,
}));
