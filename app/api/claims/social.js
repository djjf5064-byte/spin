import { platformNames } from "../../socialHandles.js";
import { createHash } from "node:crypto";
const platforms = {
  instagram: "instagram.com",
  facebook: "facebook.com",
  tiktok: "tiktok.com",
  x: "x.com",
  youtube: "youtube.com",
  threads: "threads.com",
};
const fields = [
  "page",
  "post",
  "title",
  "intro",
  "rule1",
  "rule2",
  "rule3",
  "button",
];
const defaults = [
  "",
  "",
  "Get your first 10%",
  "Complete all three tasks, then confirm below.",
  "Subscribe to our page",
  "Repost our latest post",
  "Tag a friend on the post",
  "Submit for review",
];
const key = (field) => "social:" + field;
export async function socialSettings(redis) {
  const values = await redis("MGET", ...fields.map(key));
  const config = Object.fromEntries(
    fields.map((field, i) => [field, values[i] || defaults[i]]),
  );
  if (config.page) {
    const [platform, handle] = config.page.split(" ");
    config.platform = platform;
    config.username = "@" + handle;
    config.page =
      "https://" +
      platforms[platform] +
      "/" +
      (["youtube", "tiktok"].includes(platform) ? "@" : "") +
      handle;
    if (config.post && !allowedPost(config.post, platform)) config.post = "";
  }
  config.version = createHash("sha256")
    .update(JSON.stringify(config))
    .digest("hex")
    .slice(0, 16);
  return config;
}
function allowedPost(value, platform) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname !== "/" &&
      ([platforms[platform], "www." + platforms[platform]].includes(
        url.hostname,
      ) ||
        (platform === "x" &&
          ["twitter.com", "www.twitter.com"].includes(url.hostname)))
    );
  } catch {
    return false;
  }
}
export async function editSocial(redis, send, field, value) {
  if (field === "social") {
    const s = await socialSettings(redis);
    await send(
      [
        s.title,
        s.intro,
        s.page || "Page not set",
        s.post || "Post not set",
        s.rule1,
        s.rule2,
        s.rule3,
        s.button,
        "",
        "Tap a field to change it. Use /clear post to remove a link.",
      ].join("\n"),
      {
        inline_keyboard: [
          ["page", "post"],
          ["title", "intro"],
          ["rule1", "rule2", "rule3"],
          ["button"],
        ].map((row) =>
          row.map((f) => ({ text: f, callback_data: "edit:" + f })),
        ),
      },
    );
    return;
  }
  if (field === "clear" && fields.includes(value)) {
    await redis("DEL", key(value), ...(value === "page" ? [key("post")] : []));
    return send("Reset " + value + ". /social");
  }
  if (
    !fields.includes(field) ||
    !value ||
    value.length >
      (field === "post"
        ? 500
        : field === "button"
          ? 40
          : field === "title"
            ? 60
            : 160)
  )
    return send("Check the field and length. Use /social to see settings.");
  if (field === "page") {
    value = value.replace(/^twitter /i, "x ");
    const match =
      /^(instagram|facebook|tiktok|x|youtube|threads) @?([a-zA-Z0-9_][a-zA-Z0-9_.-]{0,59})$/i.exec(
        value,
      );
    if (!match)
      return send(
        "Example: /page instagram @spinly. Supported: " +
          Object.keys(platforms).join(", "),
      );
    value = match[1].toLowerCase() + " " + match[2];
    if (value !== (await redis("GET", key("page"))))
      await redis("DEL", key("post"));
  } else if (field === "post") {
    const page = await redis("GET", key("page"));
    if (!page || !allowedPost(value, page.split(" ")[0]))
      return send(
        "Set /page first, then use a direct HTTPS post link on that platform.",
      );
  } else if (/https?:|[\x00-\x1f]/i.test(value))
    return send("Use plain text. Set links with /page and /post.");
  await redis("SET", key(field), value);
  await send("Saved " + field + " · " + value + "\n/social");
}

export function socialReviewText(ticket, social, handle) {
  const profile =
    "https://" +
    platforms[social.platform] +
    "/" +
    (["tiktok", "youtube"].includes(social.platform) ? "@" : "") +
    handle;
  return [
    "Spinly · Social check #" + ticket,
    platformNames[social.platform] + " · @" + handle,
    "Participant: " + profile,
    "Organizer: " + social.page,
    "Post: " + social.post,
    "",
    "Check before approving:",
    "1. " + social.rule1,
    "2. " + social.rule2,
    "3. " + social.rule3,
    "",
    "Approval grants 10% and unlocks the word game.",
  ].join("\n");
}
