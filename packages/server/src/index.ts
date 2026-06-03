import app from "./app";
import { config } from "./config";
import logger from "./common/logger";

app.listen(config.port, () => {
  logger.info(`ERPflash server running on port ${config.port}`);
  logger.info(`Environment: ${config.env}`);
  logger.info(`Health check: http://localhost:${config.port}/api/health`);
});
