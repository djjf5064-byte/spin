import { editSocial } from "./social.js";
import countries from "../../countries.js";

const flags = countries.map((c) => ({
  ...c,
  flag:
    c.id === "dom"
      ? "🌐"
      : String.fromCodePoint(
          ...[...c.id].map((letter) => 127365 + letter.charCodeAt(0)),
        ),
}));
const targets = [{ id: "all", name: "All countries", flag: "🌍" }, ...flags];
const key = (id) => "prompts:" + id;
export async function promptFor(redis, country, round, defaults) {
  const custom = await redis("MGET", key(country), key("all"));
  const prompts = custom.find(Boolean)?.split(" ") || defaults;
  return prompts[round % prompts.length];
}

export async function panel(
  { message, callback_query: query },
  redis,
  telegram,
  admin,
) {
  const msg = query?.message || message;
  if (
    String(msg?.chat?.id) !== admin ||
    String((query?.from || msg?.from)?.id) !== admin
  )
    return false;
  const send = (text, reply_markup) =>
    telegram("sendMessage", { chat_id: admin, text, reply_markup });
  if (query?.data === "menu:social" || query?.data === "menu:words") {
    await telegram("answerCallbackQuery", { callback_query_id: query.id });
    return panel(
      {
        message: {
          chat: msg.chat,
          from: query.from,
          text: "/" + query.data.slice(5),
        },
      },
      redis,
      telegram,
      admin,
    );
  }
  if (query?.data?.startsWith("edit:")) {
    const field = query.data.slice(5);
    await telegram("answerCallbackQuery", { callback_query_id: query.id });
    await send(
      "Edit " +
        field +
        " · " +
        (field === "page"
          ? "Reply with platform and username, e.g. instagram @spinly"
          : field === "post"
            ? "Reply with a direct HTTPS link to the latest post."
            : "Reply with the new text."),
      { force_reply: true },
    );
    return true;
  }
  if (query) {
    const target = targets.find((t) => query.data === "words:" + t.id);
    if (!target) return false;
    await telegram("answerCallbackQuery", { callback_query_id: query.id });
    const current = await redis("GET", key(target.id));
    await send(
      "Words for " +
        target.id +
        " · " +
        target.name +
        "\n" +
        (current || "Using defaults") +
        "\nReply with one word or a space-separated rotation, or /reset.",
      { force_reply: true },
    );
    return true;
  }
  const text = (msg.text || "").trim();
  if (text === "/deliveries") {
    const items = await redis("HGETALL", "deliveries");
    const list = [];
    if (Array.isArray(items)) {
      for (let i = 0; i < items.length; i += 2)
        list.push([items[i], items[i + 1]]);
    } else list.push(...Object.entries(items || {}));
    await send(
      list.length
        ? list.length + " awaiting dispatch. After shipping, use /sent TICKET"
        : "No tickets awaiting dispatch.",
    );
    for (let i = 0; i < list.length; i += 25)
      await send(
        list
          .slice(i, i + 25)
          .map(([ticket, item]) => "#" + ticket + " · " + item)
          .join("\n"),
      );
    return true;
  }
  const sent = text.match(/^\/sent #?([A-F0-9]{8}-[A-F0-9]{4})$/i);
  if (sent) {
    const count = await redis("HDEL", "deliveries", sent[1].toUpperCase());
    await send(
      count
        ? "Removed shipped ticket from queue."
        : "Ticket not in the dispatch queue.",
    );
    return true;
  }
  if (["/start", "/panel"].includes(text)) {
    await send("Spinly settings · /deliveries for dispatch", {
      inline_keyboard: [
        [
          { text: "Social tasks", callback_data: "menu:social" },
          { text: "Country words", callback_data: "menu:words" },
        ],
      ],
    });
    return true;
  }
  const edit =
    msg.reply_to_message?.from?.is_bot &&
    msg.reply_to_message.text?.match(/^Edit (\w+) ·/)?.[1];
  const command = text.match(
    /^\/(social|clear|page|post|title|intro|rule[123]|button)(?:\s+(.+))?$/,
  );
  if (command || edit) {
    await editSocial(
      redis,
      send,
      command?.[1] || edit,
      command ? command[2] : text,
    );
    return true;
  }
  if (text === "/words") {
    const rows = [];
    for (const [index, t] of targets.entries()) {
      if (!index || index % 2 === 1) rows.push([]);
      rows
        .at(-1)
        .push({ text: t.flag + " " + t.name, callback_data: "words:" + t.id });
    }
    await send(
      "Choose where to change the game words. Country settings override the global rotation.",
      { inline_keyboard: rows },
    );
    return true;
  }
  const replyTarget =
    msg.reply_to_message?.from?.is_bot &&
    msg.reply_to_message.text?.match(/^Words for ([a-z]+) ·/)?.[1];
  const [cmd, code, ...args] = text.split(/\s+/);
  const direct = cmd === "/word" || (cmd === "/reset" && code);
  const id = direct ? code?.toLowerCase() : replyTarget;
  const target = targets.find((t) => t.id === id);
  if (!target) {
    await send("Use /words to select a country, or /word fr COMET BLOOM.");
    return true;
  }
  if (cmd === "/reset") {
    await redis("DEL", key(id));
    await send(target.name + " now uses the default rotation.");
    return true;
  }
  const list = (direct ? args : text.split(/\s+/)).map((w) =>
    w.normalize("NFC").toUpperCase(),
  );
  if (
    !list.length ||
    list.length > 50 ||
    list.some((w) => w.length > 20 || !/^\p{L}{1,20}$/u.test(w))
  ) {
    await send(
      "Enter 1–50 words, letters only, up to 20 letters each. Use /words to try again.",
    );
    return true;
  }
  await redis("SET", key(id), list.join(" "));
  await send(target.name + " · Saved: " + list.join(" · "));
  return true;
}
