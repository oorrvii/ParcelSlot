/** Pure check so it can be unit-tested. Returns a list of human-readable problems (empty = fine). */
export function checkEnv(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  if (!env.DATABASE_URL) problems.push("DATABASE_URL is not set (your PostgreSQL connection string).");
  const secret = env.AUTH_SECRET;
  if (!secret) {
    problems.push("AUTH_SECRET is not set. Generate one with: openssl rand -base64 32");
  } else if (secret.length < 16 || secret === "replace-me") {
    problems.push("AUTH_SECRET is too short or still the placeholder (use at least 16 random characters).");
  }
  return problems;
}
