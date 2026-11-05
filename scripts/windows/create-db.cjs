// Creates the "bidaaye" database on the project's local PostgreSQL (used by setup.ps1).
const { Client } = require("pg");
const port = process.argv[2] || "5432";
(async () => {
  const c = new Client({ connectionString: `postgresql://bidaaye:bidaaye@localhost:${port}/postgres` });
  await c.connect();
  const r = await c.query("select 1 from pg_database where datname = 'bidaaye'");
  if (!r.rowCount) {
    await c.query("create database bidaaye owner bidaaye");
    console.log("Database bidaaye created");
  } else {
    console.log("Database bidaaye already exists");
  }
  await c.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
