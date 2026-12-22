import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { reviewSettings, reviewKey } from "../app/api/claims/settings.mjs";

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
  // A separate marker for points-only games. Prize fulfillment still requires /panel.
  let storageCheck = "skipped";
  let storageVerifiedAtBuild = false;
  if (check.status === 0) {
    try {
      storageCheck = "endpoint";
      const url = new URL(values.UPSTASH_REDIS_REST_URL);
      if (
        !url.hostname.endsWith(".upstash.io") ||
        url.port ||
        url.pathname !== "/" ||
        url.search ||
        url.hash
      )
        throw Error();
      const key = "game:" + reviewKey(values);
      async function command(...args) {
        storageCheck = "connection";
        const response = await fetch(url, {
          method: "POST",
          redirect: "error",
          headers: {
            Authorization: "Bearer " + values.UPSTASH_REDIS_REST_TOKEN,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(args),
          signal: AbortSignal.timeout(5000),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.error) {
          storageCheck = /readonly|read.only|noperm|permission|forbidden/i.test(
            data.error || "",
          )
            ? "permissions"
            : [401, 403].includes(response.status) ||
                /wrongpass|unauthorized|invalid token/i.test(data.error || "")
              ? "credentials"
              : "service";
          throw Error();
        }
        storageCheck = "response";
        return data.result;
      }
      if ((await command("PING")) !== "PONG") throw Error();
      storageVerifiedAtBuild =
        (await command("SET", key, "1")) === "OK" &&
        (await command("GET", key)) === "1";
    } catch {
      console.warn(
        "[Spinly config] Check the Upstash REST endpoint and read/write token.",
      );
    }
  }
  writeFileSync(
    "public/telegram-setup.json",
    JSON.stringify({
      webhookVerifiedAtBuild: check.status === 0,
      storageVerifiedAtBuild,
      storageCheck: storageVerifiedAtBuild ? "ok" : storageCheck,
    }),
  );
}
