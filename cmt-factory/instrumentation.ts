/**
 * Runs once when the Next.js server starts (dev and production, never during `next build`).
 * Backs up and prepares the database (migrations, first Owner) before the app serves requests.
 *
 * The Node-only code lives in instrumentation-node.ts and is imported inside this check,
 * so it never ends up in the Edge bundle.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { runStartupJobs } = await import("./instrumentation-node");
    await runStartupJobs();
  }
}
