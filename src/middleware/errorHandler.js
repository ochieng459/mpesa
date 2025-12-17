import * as logger from "../utils/logger.js";

export function errorHandler(err, req, res, next) {
  logger.default.error(err && err.stack ? err.stack : err);
  res.status(500).json({ error: "internal_server_error" });
}
