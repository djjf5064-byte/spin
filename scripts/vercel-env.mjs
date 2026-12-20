// Explicit operator action only. Never print values or Vercel error bodies.
import { campaign } from "../app/api/claims/fulfillment.js";
const env = process.env;
const target = "spinly-spin.vercel.app";
const required = [
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_ADMIN_ID",
  "TELEGRAM_WEBHOOK_SECRET",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
];
const optional = [
  "SPINLY_ORGANIZER",
  "SPINLY_SUPPORT_EMAIL",
  "SPINLY_RULES_URL",
  "SPINLY_FOLD_MODEL",
  "SPINLY_FOLD_IMAGE",
  "SPINLY_PRO_IMAGE",
];
function stop(message) {
  console.error(message);
  process.exit(1);
}
function check() {
  const missing = required.filter((k) => !env[k]);
  if (missing.length) stop("Missing " + missing.join(", "));
  if (
    !/^\d+$/.test(env.TELEGRAM_ADMIN_ID) ||
    !/^[a-zA-Z0-9_-]{32,256}$/.test(env.TELEGRAM_WEBHOOK_SECRET) ||
    !env.UPSTASH_REDIS_REST_URL.startsWith("https://")
  )
    stop("Check admin ID, webhook secret and Redis URL.");
  if (env.SPINLY_REVIEW !== "telegram")
    stop("Set SPINLY_REVIEW=telegram to enable review.");
  if (env.SPINLY_FULFILLMENT === "manual" && !campaign(env))
    stop(
      "Manual fulfillment requires organizer, rules URL, contact and model.",
    );
  if (!["off", "manual"].includes(env.SPINLY_FULFILLMENT))
    stop("Set SPINLY_FULFILLMENT to off or manual.");
}
async function run() {
  check();
  if (!process.argv.includes("--apply")) {
    console.log("Local settings checked. No changes made.");
    return;
  }
  if (!env.VERCEL_TOKEN || !env.VERCEL_PROJECT_ID?.startsWith("prj_"))
    stop("Missing VERCEL_TOKEN or VERCEL_PROJECT_ID.");
  const project = encodeURIComponent(env.VERCEL_PROJECT_ID);
  async function call(path, values) {
    const url = new URL(path, "https://api.vercel.com");
    if (env.VERCEL_TEAM_ID) url.searchParams.set("teamId", env.VERCEL_TEAM_ID);
    const res = await fetch(url, {
      redirect: "error",
      method: values ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + env.VERCEL_TOKEN,
        "Content-Type": "application/json",
      },
      body: values ? JSON.stringify(values) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok)
      stop(
        "Vercel API returned HTTP " +
          res.status +
          ". Check the project, team and access scope.",
      );
    return res.json();
  }
  const info = await call("/v9/projects/" + project);
  if (
    info.id !== env.VERCEL_PROJECT_ID ||
    !info.targets?.production?.alias?.includes(target)
  )
    stop(
      "Could not verify the production alias for " +
        target +
        ". No update sent.",
    );
  const variables = [
    ...required,
    "SPINLY_REVIEW",
    "SPINLY_FULFILLMENT",
    ...optional.filter((k) => env[k]),
  ].map((key) => ({
    key,
    value: env[key],
    type: "encrypted",
    target: ["production"],
  }));
  const result = await call(
    "/v10/projects/" + project + "/env?upsert=true",
    variables,
  );
  if (result.failed?.length || result.error)
    stop(
      "Vercel reported an incomplete update. Check project settings before redeploying.",
    );
  console.log(
    "Production variables submitted. Redeploy " + target + " to apply them.",
  );
}
run().catch(() =>
  stop("Vercel request failed. Check connectivity before retrying."),
);
