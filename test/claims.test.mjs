import test from "node:test";
import assert from "node:assert/strict";
import { handleFor } from "../app/socialHandles.js";
import countries from "../app/countries.js";
import { GET, POST } from "../app/api/claims/route.js";

test("public social usernames", () => {
  assert.equal(handleFor("instagram", " @alex.demo "), "alex.demo");
  assert.equal(handleFor("facebook", "alex.example"), "alex.example");
  assert.equal(handleFor("x", "@alex_test"), "alex_test");
  assert.equal(handleFor("x", "a.b"), "");
  assert.equal(handleFor("x", "a".repeat(16)), "");
  for (const invalid of [
    "",
    "@",
    "@@alex",
    "https://example.com",
    "al ex",
    "alex@example.org",
    "alex..x",
    "a\nb",
  ])
    assert.equal(handleFor("instagram", invalid), "");
});
test("postal formats and flag order", () => {
  assert.equal(
    countries.map((c) => c.id).join(" "),
    "be fr dom re cz ch pl de pt es nl at",
  );
  for (const c of countries) {
    assert.ok(c.pattern.test(c.example), c.name);
    assert.ok(!c.pattern.test("123"), c.name);
  }
  for (const [id, invalid] of Object.entries({
    fr: "97400",
    dom: "97400",
    re: "97100",
    pl: "00001",
    pt: "1000001",
    cz: "11000",
    nl: "1012 12",
    es: "53000",
  })) {
    assert.ok(!countries.find((c) => c.id === id).pattern.test(invalid));
  }
});
test("private Telegram review with mock transports", async (t) => {
  Object.assign(process.env, {
    VERCEL: "1",
    SPINLY_FULFILLMENT: "manual",
    SPINLY_ORGANIZER: "Example",
    SPINLY_SUPPORT_EMAIL: "help@example.com",
    SPINLY_RULES_URL: "https://example.com/rules",
    SPINLY_FOLD_MODEL: "Test phone",
    SPINLY_REVIEW: "telegram",
    TELEGRAM_WEBHOOK_SECRET: "z".repeat(32),
    TELEGRAM_ADMIN_ID: "123",
    TELEGRAM_BOT_TOKEN: "test",
    UPSTASH_REDIS_REST_URL: "https://test.invalid",
    UPSTASH_REDIS_REST_TOKEN: "mock",
  });
  const messages = [],
    cache = new Map();
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const payload = JSON.parse(opts.body);
    if (url.startsWith("https://api.telegram.org/")) {
      if (url.endsWith("sendMessage")) messages.push(payload);
      return Response.json({ ok: true });
    }
    const [op, k, v, ...rest] = payload;
    if (op === "MGET")
      return Response.json({
        result: payload.slice(1).map((k) => cache.get(k) ?? null),
      });
    if (op === "DEL") payload.slice(1).forEach((k) => cache.delete(k));
    if (op === "SET") cache.set(k, v);
    if (op === "EVAL" && v === 4) {
      cache.set(rest[0], rest.at(-1));
      cache.set(rest[3], rest[8]);
      return Response.json({ result: 1 });
    }
    if (op === "EVAL" && rest.length === 3) {
      if (cache.get(rest[0]) !== rest[1]) return Response.json({ result: 0 });
      cache.set(rest[0], rest[2]);
    } else if (op === "EVAL" && cache.get(rest[0]) === "pending")
      cache.set(rest[0], rest[1]);
    return Response.json({ result: op === "GET" ? cache.get(k) : 1 });
  });
  function request(body, iso = "FR", secret) {
    const headers = {
      "content-type": "application/json",
      "x-vercel-ip-country": iso,
    };
    if (secret) headers["x-telegram-bot-api-secret-token"] = secret;
    return new Request("https://test.invalid/api/claims", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  }
  const body = {
    token: crypto.randomUUID(),
    ticket: "01020304-FE01",
    country: "fr",
    prize: "PS5 Pro",
    games: ["Example racing"],
    data: {
      rules: "on",
      consent: "on",
      "Full name": "Alex Demo",
      City: "Paris",
      Email: "demo@example.com",
      "Shipping address": "1 Example",
      "Postal code": "75001",
      Notes: "Example note",
    },
  };
  const closed = async () => (await (await GET()).json()).unavailable;
  assert.equal(await closed(), true);
  assert.equal((await POST(request({ action: "spin" }))).status, 503);
  process.env.SPINLY_FULFILLMENT = "off";
  assert.equal((await POST(request(body))).status, 503);
  process.env.SPINLY_FULFILLMENT = "manual";
  assert.equal(
    (await POST(request({ ...body, data: { ...body.data, rules: "" } })))
      .status,
    400,
  );
  for (const country of ["us", "ca", "it", "", null, undefined]) {
    assert.equal((await POST(request({ ...body, country }, "FR"))).status, 400);
  }
  assert.equal(
    (
      await POST(
        request({ ...body, data: { ...body.data, "Postal code": "1000" } }),
      )
    ).status,
    400,
  );
  assert.equal(
    (await POST(request({ ...body, data: { ...body.data, consent: "" } })))
      .status,
    400,
  );
  assert.equal(messages.length, 0);
  const { key } = await (await POST(request(body, "US"))).json();
  assert.equal(messages.length, 1);
  for (const text of [
    body.ticket,
    "Example racing",
    "Example note",
    "1 Example",
    "75001",
  ])
    assert.ok(messages[0].text.includes(text));

  const decide = (id, i, secret = process.env.TELEGRAM_WEBHOOK_SECRET) =>
    POST(
      request(
        {
          callback_query: {
            id: "1",
            from: { id },
            message: { chat: { id: 123 }, message_id: 5 },
            data: messages.at(-1).reply_markup.inline_keyboard[0][i]
              .callback_data,
          },
        },
        "US",
        secret,
      ),
    );
  const state = async () =>
    (await (await POST(request({ key }))).json()).status;
  assert.equal((await decide(999, 0)).status, 403);
  assert.equal((await decide(123, 0, "wrong")).status, 403);
  assert.equal(await state(), "pending");
  await decide(123, 1);
  assert.equal(await state(), "declined");
  await decide(123, 0);
  assert.equal(await state(), "declined");

  assert.equal(
    (await POST(request({ game: key, action: "submit", round: 0 }))).status,
    403,
  );
  const admin = (update) =>
    POST(request(update, "US", process.env.TELEGRAM_WEBHOOK_SECRET));
  const command = (text, id = 123, reply) =>
    admin({
      message: { from: { id }, chat: { id }, text, reply_to_message: reply },
    });
  const tap = (data) =>
    admin({
      callback_query: {
        id: "cb",
        data,
        from: { id: 123 },
        message: { chat: { id: 123 } },
      },
    });
  assert.equal((await command("/panel", 99)).status, 403);
  await command("/panel");
  assert.equal(messages.at(-1).reply_markup.inline_keyboard[0].length, 2);
  await tap("menu:words");
  assert.equal(messages.at(-1).reply_markup.inline_keyboard.flat().length, 13);
  await command("/word all GARDEN");
  await tap("words:fr");
  await command("Étoile MER", 123, {
    from: { is_bot: true },
    text: messages.at(-1).text,
  });
  assert.equal(cache.get("prompts:fr"), "ÉTOILE MER");
  await tap("menu:social");
  await tap("edit:page");
  await command("instagram @example", 123, {
    from: { is_bot: true },
    text: messages.at(-1).text,
  });
  await command("/post https://example.com/invalid");
  assert.equal(cache.has("social:post"), false);
  await command("/post https://www.instagram.com/p/demo/");
  assert.equal(await closed(), false);
  process.env.TELEGRAM_BOT_TOKEN = "changed";
  assert.equal(await closed(), true);
  process.env.TELEGRAM_BOT_TOKEN = "test";
  const claim = async (ticket, retryGame) =>
    (await (await POST(request({ ...body, ticket, retryGame }))).json()).key;
  let game = await claim("01020304-FE02");
  await decide(123, 0);
  const play = async (action = "status", extra = {}) =>
    (await POST(request({ action, game, ...extra }))).json();
  const submit = (round, answer) => play("submit", { round, answer });
  assert.equal(
    (
      await POST(
        request({ action: "submit", game, round: 0, answer: "ÉTOILE" }),
      )
    ).status,
    409,
  );
  const first = await play();
  assert.equal(first.social.username, "@example");
  await command("/rule1 Follow our page");
  const tasks = [true, true, true];
  const refreshed = await play("social", {
    version: first.social.version,
    tasks,
  });
  assert.equal(refreshed.score, 0);
  assert.equal(refreshed.social.rule1, "Follow our page");
  const version = refreshed.social.version;
  assert.equal(
    (
      await POST(
        request({
          game,
          action: "social",
          version,
          tasks: [true, true, false],
          username: "alex.demo",
        }),
      )
    ).status,
    400,
  );
  for (const username of [
    undefined,
    "https://fake.example",
    "user@fake.example",
  ]) {
    assert.equal(
      (
        await POST(
          request({ game, action: "social", version, tasks, username }),
        )
      ).status,
      400,
    );
  }
  const review = () =>
    play("social", { tasks, version, username: "@alex.demo" });
  const pending = await review();
  assert.equal(pending.status, "pending");
  assert.equal(pending.score, 0);
  assert.equal(pending.word, undefined);
  const socialMessage = messages.at(-1);
  for (const field of [
    "01020304-FE02",
    "Instagram",
    "@alex.demo",
    "https://instagram.com/alex.demo",
    "Follow our page",
    refreshed.social.post,
  ])
    assert.ok(socialMessage.text.includes(field));
  assert.ok(!socialMessage.text.includes(body.data.Email));
  const before = messages.length;
  await review();
  assert.equal(messages.length, before);
  assert.equal(
    (
      await POST(
        request({ game, round: 0, answer: "ÉTOILE", action: "submit" }),
      )
    ).status,
    409,
  );
  assert.equal((await decide(999, 0)).status, 403);
  await decide(123, 1);
  assert.equal((await play()).status, "socialDeclined");
  assert.equal((await play()).score, 0);
  await review();
  const expired = messages
    .at(-1)
    .reply_markup.inline_keyboard[0][0].callback_data.split(":")[1];
  cache.delete("review:" + expired);
  await decide(123, 0);
  assert.equal((await play()).status, "expired");
  assert.equal((await play()).score, 0);
  await review();
  await decide(123, 0);
  await decide(123, 0);
  const unlocked = await play();
  assert.equal((await play()).score, 10);
  assert.equal(unlocked.score, 10);
  assert.equal(unlocked.word, "ÉTOILE");
  assert.equal(
    (await POST(request({ game, action: "social", version, tasks }))).status,
    409,
  );
  await command("/word fr SOLEIL");
  const stale = await submit(0, "ÉTOILE");
  assert.equal(stale.status, "mismatch");
  assert.equal(stale.word, "SOLEIL");
  assert.equal((await submit(0, "SOLEIL")).status, "pending");
  assert.match(messages.at(-1).text, /SOLEIL/);
  assert.ok(!messages.at(-1).text.includes(body.data.Email));
  const count = messages.length;
  await submit(0, "SOLEIL");
  assert.equal(messages.length, count);
  await decide(123, 1);
  assert.deepEqual(await play(), { round: 0, score: 10, status: "declined" });
  assert.equal(
    (
      await POST(
        request({ action: "submit", game, round: 0, answer: "SOLEIL" }),
      )
    ).status,
    403,
  );
  await command("/reset fr");
  game = await claim("01020304-FE03", game);
  await decide(123, 0);
  assert.equal((await play()).score, 10);
  assert.equal((await play()).word, "GARDEN");
  let score = 10,
    round = 0;
  while (score < 100) {
    assert.equal((await submit(round, "GARDEN")).status, "pending");
    await decide(123, 0);
    await decide(123, 0);
    const result = await play();
    assert.equal(result.round, ++round);
    assert.ok(result.score - score >= 2 && result.score - score <= 5);
    assert.deepEqual(await play(), result);
    score = result.score;
  }
  assert.equal(score, 100);
  assert.equal(cache.get("deliveries"), "01020304-FE03");
  assert.equal(
    (await POST(request({ game, action: "submit", round }))).status,
    409,
  );

  process.env.SPINLY_FULFILLMENT = "off";
  cache.delete("social:post");
  const join = {
    action: "join",
    player: "Alex",
    favorite: "Racing",
    consent: "on",
    ticket: "01020304-FE04",
    country: "fr",
    prize: "PS5 Pro",
  };
  assert.equal((await (await GET()).json()).freePlay, true);
  assert.equal((await POST(request({ ...join, data: body.data }))).status, 400);
  assert.equal((await POST(request({ ...join, country: "us" }))).status, 400);
  assert.equal((await POST(request({ action: "spin" }))).status, 503);
  for (const change of [
    { consent: "" },
    { player: " " },
    { favorite: "invalid\nextra" },
  ]) {
    assert.equal((await POST(request({ ...join, ...change }))).status, 400);
  }
  game = (await (await POST(request(join))).json()).key;
  assert.match(messages.at(-1).text, /Player: Alex/);
  assert.match(messages.at(-1).text, /Favorite game: Racing/);
  assert.ok(!cache.get("game:" + game).includes("Alex"));
  assert.ok(game);
  assert.equal((await POST(request({ game, action: "status" }))).status, 403);
  await decide(123, 0);
  const waiting = await play();
  assert.equal(waiting.social.post, "");
  assert.equal(waiting.score, 0);
  assert.equal(
    (
      await POST(
        request({ game, action: "submit", round: 0, answer: "GARDEN" }),
      )
    ).status,
    409,
  );
  await command("/post https://www.instagram.com/p/newpost/");
  const checklist = await play();
  assert.equal(checklist.social.platform, "instagram");
  await play("social", {
    username: "alex",
    tasks: [true, true, true],
    version: checklist.social.version,
  });
  assert.equal((await play()).status, "pending");
  await decide(123, 0);
  assert.equal((await play()).score, 10);
  assert.equal((await play()).word, "GARDEN");
  await submit(0, "GARDEN");
  await decide(123, 1);
  assert.equal((await play()).status, "retry");
  round = 0;
  score = 10;
  while (score < 100) {
    assert.equal((await submit(round, "GARDEN")).status, "pending");
    await decide(123, 0);
    const next = await play();
    assert.ok(next.score > score);
    score = next.score;
    round++;
  }
  assert.equal(score, 100);
  assert.equal(cache.get("deliveries"), "01020304-FE03");
});
