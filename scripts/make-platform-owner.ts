/**
 * Makes an account a platform owner (someone who can create and manage societies).
 * If the email already has an account it is promoted; otherwise a new account is created.
 *
 *   PowerShell:
 *     $env:OWNER_EMAIL="you@example.com"
 *     $env:OWNER_NAME="Your Name"            # only needed when creating a new account
 *     $env:OWNER_PASSWORD="a-long-password"  # only needed when creating a new account
 *     npm run make-owner
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set OWNER_EMAIL before running this script.");

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    await db.user.update({ where: { id: existing.id }, data: { isPlatformOwner: true, isActive: true } });
    console.log(`${email} is now a platform owner. Sign in and you will land on the platform area.`);
    return;
  }

  const name = process.env.OWNER_NAME?.trim();
  const password = process.env.OWNER_PASSWORD;
  if (!name || !password) throw new Error("No account has that email yet. Also set OWNER_NAME and OWNER_PASSWORD to create one.");
  if (password.length < 8 || password.length > 72) throw new Error("OWNER_PASSWORD must be 8 to 72 characters.");

  await db.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10), isPlatformOwner: true } });
  console.log(`Created platform owner ${email}. Sign in and you will land on the platform area.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
