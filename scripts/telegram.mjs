import { randomBytes } from "node:crypto";

const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret } =
  process.env;
function stop(message) {
  console.error(message);
  process.exit(1);
}
async function api(method, params = {}) {
  const response = await fetch(
    "https://api.telegram.org/bot" + token + "/" + method,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    },
  );
  const data = await response.json();
  if (!response.ok || !data.ok)
    stop(
      "Telegram rejected " +
        method +
        ". Check your bot credentials and webhook settings.",
    );
  return data.result;
}
async function main() {
  const [mode, origin] = process.argv.slice(2);
  if (!token || !["id", "connect"].includes(mode))
    stop(
      "Set TELEGRAM_BOT_TOKEN, then run with id or connect https://YOUR-DOMAIN.",
    );
  const current = await api("getWebhookInfo");
  if (mode === "id") {
    if (current.url)
      stop(
        "This bot already has a webhook. Use a new dedicated bot for ID lookup.",
      );
    const challenge = "/spinly_" + randomBytes(6).toString("hex");
    console.log(
      "In the next 90 seconds, send this exact message to your bot in a private chat from your admin account:",
    );
    console.log(challenge);
    for (let i = 0; i < 30; i++) {
      const updates = await api("getUpdates", {});
      const msg = updates.find(
        ({ message: m }) => m?.chat?.type === "private" && m.text === challenge,
      )?.message;
      if (msg) {
        console.log("TELEGRAM_ADMIN_ID=" + msg.chat.id);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    stop("No matching message found. Retry with a new dedicated bot.");
  }
  if (
    !origin ||
    !URL.canParse(origin) ||
    !origin.startsWith("https://") ||
    new URL(origin).origin !== origin.replace(/\/$/, "")
  )
    stop("Supply the HTTPS origin only, without a path.");
  if (!/^[a-zA-Z0-9_-]{32,256}$/.test(secret || ""))
    stop("Set TELEGRAM_WEBHOOK_SECRET to the same value as in Vercel.");
  const url = new URL("/api/claims", origin).href;
  if (current.url && current.url !== url)
    stop("This bot already points to another deployment. No changes made.");
  const config = await (
    await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000) })
  ).json();
  if (config.live !== true)
    stop(
      "Configure Telegram and Redis in Vercel, then redeploy before connecting.",
    );
  const admin = process.env.TELEGRAM_ADMIN_ID;
  if (!/^\d+$/.test(admin || "")) stop("Set your numeric TELEGRAM_ADMIN_ID.");
  const chat = await api("getChat", { chat_id: admin });
  if (chat.type !== "private" || String(chat.id) !== admin)
    stop("Start the bot from your private admin chat.");
  await api("setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
  });
  const info = await api("getWebhookInfo");
  if (
    info.url !== url ||
    !["message", "callback_query"].every((type) =>
      info.allowed_updates?.includes(type),
    )
  )
    stop("Webhook registration could not be verified.");
  console.log(
    "Webhook registered. Send /panel in your private admin chat to test delivery.",
  );
}
main().catch(() =>
  stop(
    "Could not reach Telegram or the deployed app. Check network access and the public deployment URL.",
  ),
);
