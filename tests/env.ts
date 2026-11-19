// Environment of the tests: read before the configuration of the server is loaded
import dotenv from "dotenv";

dotenv.config();

process.env.NODE_ENV = "test";
process.env.DB_DATABASE = process.env.TEST_DB_DATABASE || "coaching_test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.OTP_TEST_CODE = "24681357";
process.env.SENDGRID_API_KEY = "";
process.env.APP_LATEST_VERSION = "1.4.0";
process.env.APP_MIN_VERSION = "1.2.0";
