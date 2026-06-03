import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export const config = {
  env: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "3000", 10),
  db: {
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432", 10),
    name: process.env.DB_NAME || "erpflash",
    user: process.env.DB_USER || "erpflash",
    password: process.env.DB_PASSWORD || "erpflash",
  },
  jwt: {
    secret: process.env.JWT_SECRET || "dev-secret-change-me",
    expiresIn: process.env.JWT_EXPIRES_IN || "24h",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },
  kingdee: {
    apiBase: process.env.KINGDEE_API_BASE || "",
    appKey: process.env.KINGDEE_APP_KEY || "",
    appSecret: process.env.KINGDEE_APP_SECRET || "",
  },
  license: {
    secret: process.env.LICENSE_SECRET || "erpflash-license-key-change-in-production",
    // 默认订阅周期(月)
    defaultDurationMonths: 12,
    // 到期后宽限期（天）
    gracePeriodDays: 7,
    // 新注册公司默认试用期（天），0 表示无试用
    trialDays: 30,
  },
};
