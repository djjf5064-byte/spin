import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { reviewSettings } from "../app/api/claims/settings.mjs";

const { issues, values } = reviewSettings(process.env);
if (process.env.VERCEL) {
  console.log(
    "[Spinly config]",
    issues.length ? issues.join(", ") : "Review settings present.",
  );
}

// Only this project's production build may register the fixed webhook.
// Never expose Telegram responses or credentials in the generated status.
if (
  process.env.VERCEL_ENV === "production" &&
  process.env.VERCEL_GIT_REPO_OWNER === "djjf5064-byte" &&
  process.env.VERCEL_GIT_REPO_SLUG === "spin" &&
  !issues.length
) {
  const check = spawnSync(
    process.execPath,
    ["scripts/telegram.mjs", "connect", "https://spinly-spin.vercel.app"],
    {
      env: values,
      timeout: 55000,
      stdio: "inherit",
    },
  );
  writeFileSync(
    "public/telegram-setup.json",
    JSON.stringify({
      webhookVerifiedAtBuild: check.status === 0,
    }),
  );
}
