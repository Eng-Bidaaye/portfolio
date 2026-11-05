/**
 * Creates (or resets) an admin account. There is no public registration.
 *
 *   npm run admin:create -- --email you@example.com --name "Your Name"
 *   npm run admin:reset-password -- --email you@example.com
 *
 * The password is read from ADMIN_PASSWORD, or prompted for interactively (hidden input).
 */
import readline from "node:readline";
import { prisma } from "../db.js";
import { hashPassword, PASSWORD_MESSAGE, PASSWORD_RULE } from "../lib/security.js";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function promptHidden(q: string): Promise<string> {
  if (!process.stdin.isTTY) throw new Error("No TTY: set ADMIN_PASSWORD instead.");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Mask characters as they are typed
  const anyRl = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
  let muted = false;
  anyRl._writeToOutput = (s: string) => {
    if (!muted || s.includes("\n")) anyRl.output.write(s);
    else anyRl.output.write("*");
  };
  return new Promise((resolve) => {
    rl.question(q, (a) => {
      rl.close();
      process.stdout.write("\n");
      resolve(a);
    });
    muted = true;
  });
}

async function main() {
  const resetOnly = process.argv.includes("--reset");
  const email = (arg("email") ?? process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = arg("name") ?? process.env.ADMIN_NAME ?? "Administrator";
  if (!email) throw new Error("Provide --email or ADMIN_EMAIL");
  const password = process.env.ADMIN_PASSWORD || (await promptHidden("New password: "));
  if (!PASSWORD_RULE.test(password)) throw new Error(PASSWORD_MESSAGE);
  const passwordHash = await hashPassword(password);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (resetOnly && !existing) throw new Error(`No user with email ${email}`);
  if (existing) {
    await prisma.user.update({ where: { email }, data: { passwordHash, isActive: true, ...(resetOnly ? {} : { role: "ADMIN" }) } });
    await prisma.session.deleteMany({ where: { userId: existing.id } });
    console.log(`Password updated for ${email}. All existing sessions were signed out.`);
  } else {
    await prisma.user.create({ data: { email, name, role: "ADMIN", passwordHash } });
    console.log(`Admin account created: ${email}`);
  }
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
