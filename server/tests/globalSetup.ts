import "dotenv/config"; // picks up TEST_DATABASE_URL from server/.env
/**
 * Recreates the test database from prisma/migrations/*.sql.
 * (Uses pg directly so the suite can run where the Prisma CLI engine is unavailable.
 *  Where it IS available you can instead run: prisma migrate reset --force)
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

export default async function setup() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "postgresql://bidaaye:bidaaye@localhost:5432/bidaaye_test");
  const dbName = url.pathname.slice(1);
  // This suite DROPS the database below, so never let a misconfigured URL point at real data.
  if (!/test/i.test(dbName)) throw new Error(`Refusing to run tests: TEST_DATABASE_URL database "${dbName}" must have "test" in its name.`);
  const admin = new URL(url.toString());
  admin.pathname = "/postgres";
  admin.search = "";
  const c = new pg.Client({ connectionString: admin.toString() });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  await c.query(`CREATE DATABASE "${dbName}"`);
  await c.end();

  const db = new pg.Client({ connectionString: url.toString().split("?")[0] });
  await db.connect();
  const dir = path.resolve("prisma/migrations");
  for (const m of fs
    .readdirSync(dir)
    .filter((d) => fs.statSync(path.join(dir, d)).isDirectory())
    .sort()) {
    await db.query(fs.readFileSync(path.join(dir, m, "migration.sql"), "utf8"));
  }
  await db.end();
  fs.rmSync(".test-uploads", { recursive: true, force: true });
}
