import "dotenv/config"; // picks up TEST_DATABASE_URL from server/.env
// Runs before any test module imports src/config.ts
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://bidaaye:bidaaye@localhost:5432/bidaaye_test?schema=public";
process.env.SESSION_SECRET = "test-secret-0123456789abcdef0123456789abcdef";
process.env.UPLOAD_DIR = "./.test-uploads";
process.env.APP_URL = "http://localhost:5173";
process.env.ANALYTICS_SALT = "test-salt";
