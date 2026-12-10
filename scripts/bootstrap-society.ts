/**
 * Creates a society and its first admin account in an EMPTY (non-demo) database.
 * Values come from environment variables so the password never appears in your shell history:
 *
 *   PowerShell:
 *     $env:BOOTSTRAP_SOCIETY="Maple Residency"
 *     $env:BOOTSTRAP_ADMIN_NAME="Asha Rao"
 *     $env:BOOTSTRAP_ADMIN_EMAIL="asha@example.com"
 *     $env:BOOTSTRAP_ADMIN_PASSWORD="a-long-temporary-password"
 *     npm run bootstrap
 *
 * Then sign in, change the password on the Profile page, and add buildings, residents, team and
 * delivery windows from the admin screens.
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

function need(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} before running this script.`);
  return value;
}

async function main() {
  const societyName = need("BOOTSTRAP_SOCIETY");
  const adminName = need("BOOTSTRAP_ADMIN_NAME");
  const email = need("BOOTSTRAP_ADMIN_EMAIL").toLowerCase();
  const password = need("BOOTSTRAP_ADMIN_PASSWORD");
  if (password.length < 8 || password.length > 72) throw new Error("BOOTSTRAP_ADMIN_PASSWORD must be 8 to 72 characters.");

  const slug = societyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!slug) throw new Error("The society name must contain letters or numbers.");
  if (await db.society.findUnique({ where: { slug } })) throw new Error(`A society with the slug "${slug}" already exists.`);
  if (await db.user.findUnique({ where: { email } })) throw new Error(`An account with the email ${email} already exists.`);

  const passwordHash = await bcrypt.hash(password, 10);
  await db.$transaction(async (tx) => {
    const society = await tx.society.create({ data: { name: societyName, slug } });
    const user = await tx.user.create({ data: { name: adminName, email, passwordHash } });
    await tx.societyMembership.create({ data: { societyId: society.id, userId: user.id, role: "SOCIETY_ADMIN" } });
  });

  console.log(`Created society "${societyName}" and admin ${email}.`);
  console.log("Sign in, change the password on the Profile page, then add residents, team and delivery windows.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
