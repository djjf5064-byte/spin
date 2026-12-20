export const platformNames = {
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X (Twitter)",
  threads: "Threads",
  youtube: "YouTube",
  tiktok: "TikTok",
};

// Accept public usernames only. Never request a password or a login code.
export function handleFor(platform, value) {
  if (typeof value !== "string" || value.length > 80) return "";
  const name = value.trim().replace(/^@/, "").normalize("NFC");
  const rules = {
    instagram: /^[a-zA-Z0-9_][a-zA-Z0-9_.]{0,29}$/,
    threads: /^[a-zA-Z0-9_][a-zA-Z0-9_.]{0,29}$/,
    facebook: /^[a-zA-Z0-9.]{5,50}$/,
    x: /^[a-zA-Z0-9_]{1,15}$/,
    youtube: /^[\p{L}\p{M}\p{N}_.-]{3,30}$/u,
    tiktok: /^[a-zA-Z0-9_.]{2,24}$/,
  };
  if (
    !Object.hasOwn(rules, platform) ||
    !rules[platform].test(name) ||
    name.startsWith(".") ||
    name.endsWith(".") ||
    name.includes("..")
  )
    return "";
  return name;
}
