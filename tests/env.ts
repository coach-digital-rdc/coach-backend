// Environment of the tests: read before the configuration of the server is loaded
import dotenv from "dotenv";

dotenv.config();

process.env.NODE_ENV = "test";
// Time of Kinshasa (UTC+1), as on the servers of the DRC: the period filters must not depend on it
process.env.TZ = process.env.TZ || "Africa/Kinshasa";
process.env.DB_DATABASE = process.env.TEST_DB_DATABASE || "coaching_test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.OTP_TEST_CODE = "24681357";
process.env.SENDGRID_API_KEY = "";
// The end-to-end server offers no update, unless a run asks for one (update flow)
process.env.APP_LATEST_VERSION = process.env.E2E ? process.env.E2E_APP_LATEST_VERSION || "" : "1.4.0";
process.env.APP_MIN_VERSION = process.env.E2E ? process.env.E2E_APP_MIN_VERSION || "" : "1.2.0";
