/** Runs once when the server starts. Fails early and clearly if the configuration is incomplete. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { checkEnv } = await import("@/lib/env");
  const problems = checkEnv(process.env);
  if (problems.length > 0) {
    throw new Error(`ParcelSlot cannot start. Fix these environment variables (see .env.example):\n- ${problems.join("\n- ")}`);
  }
}
