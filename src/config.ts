import { allowedOrigins } from "./constants";
import dotenv from "dotenv";

dotenv.config();

const port = process.env.PORT || 3000;

const config = {
  port,

  env: process.env.NODE_ENV || "production",

  allowedOrigins: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",")
    : allowedOrigins,

  secret: process.env.JWT_SECRET || "",

  // Fixed login code of the automated tests (B27), only when NODE_ENV is "test": the
  // end-to-end runs cannot read an e-mail. Never set in production.
  otpTestCode:
    process.env.NODE_ENV === "test" ? process.env.OTP_TEST_CODE || "" : "",

  // Versions of the mobile application checked at start-up (B28)
  app: {
    latestVersion: process.env.APP_LATEST_VERSION || "",
    minVersion: process.env.APP_MIN_VERSION || "",
    downloadUrl: process.env.APP_DOWNLOAD_URL || "",
  },

  salt: process.env.PASSWORD_SALT || "",

  database: {
    port: parseInt(process.env.DB_PORT || "5432", 10),
    host: process.env.DB_HOST || "",
    username: process.env.DB_USERNAME || "",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_DATABASE || "",
  },
  supertset: {
    host: process.env.SUPERSET_HOST || "",
    user: process.env.SUPERSET_USER || "",
    password: process.env.SUPERSET_PASSWORD || "",
    dashboard: process.env.SUPERSET_DASHBOARD_ID || "",
  },
};

export default config;
