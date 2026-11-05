import { createApp } from "./app.js";
import { config } from "./config.js";
import { prisma } from "./db.js";

const app = createApp();
// Express 5 reports listen failures (e.g. port already in use) through this callback.
const server = app.listen(config.PORT, (err?: Error) => {
  if (err) {
    console.error(`Could not start the API on port ${config.PORT}: ${err.message}`);
    process.exit(1);
  }
  console.log(`BIDAAYE API listening on :${config.PORT} (${config.NODE_ENV})`);
});

// Hourly housekeeping: expired sessions and reset tokens.
const cleanup = setInterval(async () => {
  const now = new Date();
  await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }).catch(() => undefined);
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } }).catch(() => undefined);
}, 3600_000);
cleanup.unref();

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
