import { writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
try {
  writeFileSync(
    new URL("../.env.local", import.meta.url),
    `# Private to this checkout. Never commit or share this file.
# Telegram bot token and numeric private chat ID
TELEGRAM_BOT_TOKEN=
TELEGRAM_ADMIN_ID=
TELEGRAM_WEBHOOK_SECRET=${randomBytes(32).toString("hex")}
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
# Review remains unavailable without all five settings above.
SPINLY_REVIEW=telegram
# Switch off to manual only when inventory and fulfillment are confirmed.
SPINLY_FULFILLMENT=off
SPINLY_ORGANIZER=""
SPINLY_SUPPORT_EMAIL=
SPINLY_RULES_URL=
SPINLY_FOLD_MODEL=""
# Optional official Apple product image URLs
SPINLY_FOLD_IMAGE=
SPINLY_PRO_IMAGE=
# Only needed for the optional Vercel sync command
VERCEL_PROJECT_ID=
VERCEL_TEAM_ID=
VERCEL_TOKEN=
`,
    { flag: "wx", mode: 0o600 },
  );
  console.log("Created private .env.local with a random webhook secret.");
} catch (err) {
  if (err.code !== "EEXIST") throw err;
  console.log("Existing .env.local preserved.");
}
