import { createHash } from "node:crypto";
const checks = {
  VERCEL: Boolean,
  SPINLY_REVIEW: (value) => value === "telegram",
  TELEGRAM_BOT_TOKEN: Boolean,
  TELEGRAM_ADMIN_ID: (value) => /^\d+$/.test(value),
  TELEGRAM_WEBHOOK_SECRET: (value) => /^[a-zA-Z0-9_-]{32,256}$/.test(value),
  UPSTASH_REDIS_REST_URL: (value) =>
    value.startsWith("https://") && URL.canParse(value),
  UPSTASH_REDIS_REST_TOKEN: Boolean,
};

export function reviewSettings(source) {
  const values = {};
  const issues = [];
  for (const [key, valid] of Object.entries(checks)) {
    const value = (source[key] || "").trim();
    values[key] = value;
    if (!valid(value))
      issues.push(key + (value ? " (invalid format)" : " (missing)"));
  }
  return { values, issues };
}

export function reviewKey(env) {
  return (
    "panel-ready:" +
    createHash("sha256")
      .update(
        JSON.stringify([
          env.TELEGRAM_BOT_TOKEN,
          env.TELEGRAM_ADMIN_ID,
          env.TELEGRAM_WEBHOOK_SECRET,
        ]),
      )
      .digest("hex")
  );
}
