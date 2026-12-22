import { reviewSettings, reviewKey } from "./settings.mjs";
import {
  officialImage,
  campaign,
  draw,
  bind,
  complete,
} from "./fulfillment.js";
import { handleFor } from "../../socialHandles.js";
import { socialSettings, socialReviewText } from "./social.js";
import { panel, promptFor } from "./panel.js";
import { words, advance } from "../../words.js";
import { randomUUID, createHash } from "node:crypto";
import countries, { prizes, fields } from "../../countries.js";

const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status = 400) => reply({ error: "Request unavailable" }, status);
function settings() {
  const { values, issues } = reviewSettings(process.env);
  return { env: values, live: issues.length === 0 };
}
// A successful authenticated /panel exchange proves both directions work.
// Rotating the bot, webhook secret or admin requires a fresh check.
function panelKey() {
  const { env } = settings();
  return reviewKey(env);
}
async function gameReady() {
  const key = panelKey();
  const [panel, registration] = await redis("MGET", key, "game:" + key);
  return !!(panel || registration);
}
async function ready() {
  const [panelSeen, social] = await Promise.all([
    redis("GET", panelKey()),
    socialSettings(redis),
  ]);
  return !!(panelSeen && social.page && social.post);
}
function gameOnly() {
  return (
    !process.env.SPINLY_FULFILLMENT || process.env.SPINLY_FULFILLMENT === "off"
  );
}
export async function GET() {
  const { live } = settings();
  const giveaway = live ? campaign(process.env) : null;
  const freePlay = live && gameOnly() && (await gameReady().catch(() => false));
  const open = freePlay || (giveaway && (await ready().catch(() => false)));
  return reply({
    live,
    freePlay,
    giveaway,
    images: {
      1: officialImage(process.env.SPINLY_FOLD_IMAGE),
      2: officialImage(process.env.SPINLY_PRO_IMAGE),
    },
    unavailable: !open,
  });
}
async function redis(...command) {
  const { env } = settings();
  const res = await fetch(env.UPSTASH_REDIS_REST_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.UPSTASH_REDIS_REST_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(3000),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw Error();
  return data.result;
}
async function telegram(method, params) {
  const { env } = settings();
  const res = await fetch(
    "https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/" + method,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!res.ok || !(await res.json()).ok) throw Error();
}
const transition =
  "if redis.call('get',KEYS[1]) == 'pending' then redis.call('set',KEYS[1],ARGV[1],'EX',7200); return 1 end return 0";
async function callback(query) {
  const { env } = settings();
  if (!query) return reply({ ok: true });
  if (
    String(query.from?.id) !== env.TELEGRAM_ADMIN_ID ||
    String(query.message?.chat?.id) !== env.TELEGRAM_ADMIN_ID
  )
    return fail(403);
  const match = /^(accepted|declined):([a-f0-9-]{36})$/.exec(query.data);
  if (!match) return fail();
  const [, status, key] = match;
  const done = await redis("EVAL", transition, 1, "review:" + key, status);
  await telegram("answerCallbackQuery", {
    callback_query_id: query.id,
    text: done ? "Request " + status : "Already reviewed or expired",
  });
  await telegram("editMessageReplyMarkup", {
    chat_id: env.TELEGRAM_ADMIN_ID,
    message_id: query.message.message_id,
    reply_markup: { inline_keyboard: [] },
  });
  return reply({ ok: true });
}
const valid = (v, max) =>
  typeof v === "string" &&
  v.trim().length > 0 &&
  v.length <= max &&
  !/[\x00-\x1f\x7f]/.test(v);
export async function POST(req) {
  const { env, live } = settings();
  if (!live) return fail(503);
  const secret = req.headers.get("x-telegram-bot-api-secret-token");
  if (secret !== null && secret !== env.TELEGRAM_WEBHOOK_SECRET)
    return fail(403);
  if (
    !req.headers.get("content-type")?.includes("application/json") ||
    Number(req.headers.get("content-length")) > 16000
  )
    return fail();
  const body = await req.json().catch(() => null);
  if (!body) return fail();
  try {
    if (secret) {
      if (
        body.message ||
        /^(words|edit|menu):/.test(body.callback_query?.data)
      ) {
        const ok = await panel(body, redis, telegram, env.TELEGRAM_ADMIN_ID);
        if (ok && body.message?.text?.trim() === "/panel")
          await redis("SET", panelKey(), "1");
        return ok ? reply({ ok: true }) : fail(403);
      }
      return await callback(body.callback_query);
    }
    const giveaway = campaign(process.env);
    if (body.game) return await play(body, giveaway);
    if (body.key) {
      if (!/^[a-f0-9-]{36}$/.test(body.key)) return fail();
      return reply({
        status: (await redis("GET", "review:" + body.key)) || "expired",
      });
    }
    const ip =
      req.headers.get("x-vercel-forwarded-for") ||
      req.headers.get("x-forwarded-for") ||
      "unknown";
    const hash = createHash("sha256").update(ip).digest("hex");
    if (body.action === "join" && gameOnly()) {
      const country = countries.find((c) => c.id === body.country);
      if (
        !country ||
        !prizes.includes(body.prize) ||
        !valid(body.player, 40) ||
        (body.favorite !== "" && !valid(body.favorite, 70)) ||
        body.consent !== "on" ||
        typeof body.ticket !== "string" ||
        !/^[A-F0-9]{8}-[A-F0-9]{4}$/.test(body.ticket) ||
        Object.keys(body).some(
          (k) =>
            ![
              "action",
              "ticket",
              "country",
              "prize",
              "player",
              "favorite",
              "consent",
            ].includes(k),
        )
      )
        return fail();
      if (!(await gameReady())) return fail(503);
      if (!(await redis("SET", "limit:" + hash, 1, "NX", "EX", 15)))
        return fail(429);
      if (!(await redis("SET", "ticket:" + body.ticket, 1, "NX", "EX", 86400)))
        return fail(409);
      const key = randomUUID();
      const state = {
        freePlay: true,
        ticket: body.ticket,
        country: country.id,
        round: 0,
        score: 0,
      };
      await redis("SET", "game:" + key, JSON.stringify(state), "EX", 7200);
      await redis("SET", "review:" + key, "pending", "EX", 45);
      await notify(
        key,
        [
          "Word challenge · #" + body.ticket,
          "Player: " + body.player.trim(),
          country.name + " · " + body.prize,
          ...(body.favorite ? ["Favorite game: " + body.favorite.trim()] : []),
          "Game only · No delivery",
        ].join("\n"),
      );
      return reply({ key });
    }
    if (!giveaway) return fail(503);
    if (body.action === "spin") {
      if (!(await ready())) return fail(503);
      return reply(await draw(redis, hash));
    }
    const { data, games, prize, ticket } = body;
    const location = countries.find((c) => c.id === body.country);
    if (
      data?.rules !== "on" ||
      (data?.Color !== undefined &&
        data.Color !== "" &&
        !valid(data.Color, 40)) ||
      !location ||
      !prizes.includes(prize) ||
      !data ||
      data.consent !== "on" ||
      typeof ticket !== "string" ||
      !/^([A-F0-9]{8}-[A-F0-9]{4})$/.test(ticket) ||
      !fields.every((k) => valid(data[k], 90)) ||
      !/^\S+@\S+\.\S+$/.test(data.Email) ||
      !location.pattern.test(data["Postal code"]) ||
      !Array.isArray(games) ||
      games.length > 10 ||
      !games.every((g) => valid(g, 70)) ||
      (games.length && !["PS5 Pro", "Xbox"].includes(prize)) ||
      typeof data.Notes !== "string" ||
      data.Notes.length > 350
    )
      return fail();
    let progress = { round: 0, score: 0 };
    if (body.retryGame) {
      if (
        typeof body.retryGame !== "string" ||
        !/^[a-f0-9-]{36}$/.test(body.retryGame)
      )
        return fail();
      const previous = JSON.parse(
        (await redis("GET", "game:" + body.retryGame)) || "null",
      );
      if (
        previous?.status !== "declined" ||
        previous.token !== body.token ||
        previous.prize !== prize ||
        previous.country !== location.id
      )
        return fail(403);
      progress = { round: previous.round, score: previous.score };
    }
    if (!(await redis("SET", "limit:" + hash, 1, "NX", "EX", 15)))
      return fail(429);
    if (!(await redis("SET", "ticket:" + ticket, 1, "NX", "EX", 86400)))
      return fail(409);
    const key = randomUUID();
    await redis("SET", "review:" + key, "pending", "EX", 45);
    if (!(await bind(redis, body.token, prize, key, body.retryGame)))
      return fail(409);
    const displayPrize = prize === prizes[1] ? giveaway.model : prize;
    const text = [
      "Delivery review · #" + ticket,
      displayPrize + " · " + location.name,
      "Color: " + (data.Color || "No preference"),
      ...fields.map((k) => k + ": " + data[k]),
      "Games: " + (games.join(", ") || "—"),
      "Notes: " + (data.Notes.replace(/\s+/g, " ").trim() || "—"),
    ].join("\n");
    await redis(
      "SET",
      "game:" + key,
      JSON.stringify({
        ticket,
        country: location.id,
        prize,
        ...progress,
        token: body.token,
        displayPrize,
      }),
      "EX",
      7200,
    );
    await notify(key, text);
    return reply({ key });
  } catch {
    return fail(502);
  }
}

async function notify(key, text) {
  const { env } = settings();
  await telegram("sendMessage", {
    chat_id: env.TELEGRAM_ADMIN_ID,
    text,
    protect_content: true,
    link_preview_options: { is_disabled: true },
    reply_markup: {
      inline_keyboard: [
        [
          { text: "✓ Accept", callback_data: "accepted:" + key },
          { text: "✕ Decline", callback_data: "declined:" + key },
        ],
      ],
    },
  });
}

// Conditional writes prevent duplicate submissions and double scoring across tabs.
const replaceGame =
  "if redis.call('get',KEYS[1]) == ARGV[1] then redis.call('set',KEYS[1],ARGV[2],'EX',7200); return 1 end return 0";
async function play(
  { game, round, action, tasks, answer, version, username },
  giveaway,
) {
  const { env } = settings();
  if (
    typeof game !== "string" ||
    !/^[a-f0-9-]{36}$/.test(game) ||
    !["submit", "status", "social"].includes(action)
  )
    return fail();
  if ((await redis("GET", "review:" + game)) !== "accepted") return fail(403);
  const id = "game:" + game;
  const raw = await redis("GET", id);
  if (!raw) return fail(410);
  const state = JSON.parse(raw);
  if (!state.freePlay && (!giveaway || !state.token)) return fail(410);
  const save = () =>
    redis("EVAL", replaceGame, 1, id, raw, JSON.stringify(state));
  const prompt = () => promptFor(redis, state.country, state.round, words);
  if (state.status === "declined" && action !== "status") return fail(403);
  if (state.score === 0 && !state.wordsOnly) {
    if (action === "submit") return fail(409);
    const social = await socialSettings(redis);
    const checklist = (status) => reply({ score: 0, round: 0, status, social });
    if (state.socialReview) {
      const result =
        (await redis("GET", "review:" + state.socialReview)) || "expired";
      if (result === "pending") return checklist("pending");
      delete state.socialReview;
      if (result === "accepted") {
        state.score = 10;
        state.status = "ready";
      } else {
        state.status = result === "declined" ? "socialDeclined" : "expired";
      }
      if (!(await save())) return fail(409);
      if (!state.score) return checklist(state.status);
    } else {
      if (
        action === "status" ||
        social.version !== version ||
        !social.page ||
        !social.post
      )
        return checklist(state.status || "ready");
      const handle = handleFor(social.platform, username);
      if (
        !handle ||
        !Array.isArray(tasks) ||
        tasks.length !== 3 ||
        !tasks.every((t) => t === true)
      )
        return fail();
      const key = randomUUID();
      await redis("SET", "review:" + key, "pending", "EX", 45);
      state.socialReview = key;
      state.status = "pending";
      if (!(await save())) return fail(409);
      await notify(key, socialReviewText(state.ticket, social, handle));
      return checklist("pending");
    }
  } else if (action === "social") {
    return fail(409);
  } else if (state.pending) {
    const status = (await redis("GET", "review:" + state.pending)) || "expired";
    if (status !== "pending") {
      if (status === "accepted") {
        state.score = advance(state.score);
        state.round++;
      }
      delete state.pending;
      delete state.pendingWord;
      state.status = state.freePlay && status === "declined" ? "retry" : status;
      if (!state.freePlay && state.score === 100) {
        if (!(await complete(redis, game, raw, state))) return fail(409);
        await telegram("sendMessage", {
          chat_id: env.TELEGRAM_ADMIN_ID,
          text:
            "Ready for dispatch · #" +
            state.ticket +
            " · " +
            state.displayPrize +
            "\nMatch this ticket with its delivery review. Use /deliveries for the queue.",
        }).catch(() => {
          /* The persistent queue remains available. */
        });
      } else if (!(await save())) return fail(409);
    }
  } else if (action === "submit") {
    if (
      (!state.wordsOnly && state.score < 10) ||
      state.score >= 100 ||
      round !== state.round
    )
      return fail(409);
    const word = await prompt();
    if (answer !== word)
      return reply({
        score: state.score,
        round: state.round,
        word,
        status: "mismatch",
      });
    const key = randomUUID();
    await redis("SET", "review:" + key, "pending", "EX", 45);
    state.pending = key;
    state.pendingWord = word;
    state.status = "pending";
    if (!(await save())) return fail(409);
    await notify(
      key,
      [
        "Spinly · Word game #" + state.ticket,
        "Round " + (round + 1) + " · " + word,
        "Progress: " + state.score + "%",
      ].join("\n"),
    );
  }
  return reply({
    score: state.score,
    round: state.round,
    status: state.status || "ready",
    ...(state.pending
      ? { word: state.pendingWord }
      : (state.wordsOnly || state.score >= 10) &&
          state.score < 100 &&
          !state.pending &&
          state.status !== "declined"
        ? { word: await prompt() }
        : {}),
  });
}
