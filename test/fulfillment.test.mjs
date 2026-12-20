import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import {
  officialImage,
  campaign,
  draw,
  bind,
  complete,
} from "../app/api/claims/fulfillment.js";
import { prizes } from "../app/countries.js";
test("manual mode requires public fulfillment details", () => {
  const settings = {
    SPINLY_FULFILLMENT: "manual",
    SPINLY_ORGANIZER: "Example",
    SPINLY_SUPPORT_EMAIL: "help@example.com",
    SPINLY_RULES_URL: "https://example.com/rules",
    SPINLY_FOLD_MODEL: "Example Fold",
  };
  assert.equal(campaign(settings).quantity, 50);
  for (const field of Object.keys(settings))
    assert.equal(campaign({ ...settings, [field]: "" }), null);
});
test(
  "finite stock, reservation expiry, ownership and dispatch",
  { skip: !process.env.REDIS_BIN_DIR },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "spin-stock-"));
    const socket = join(dir, "redis.sock");
    const binary = (name) => join(process.env.REDIS_BIN_DIR, name);
    const server = spawn(binary("redis-server"), [
      "--port",
      "0",
      "--dir",
      dir,
      "--save",
      "",
      "--unixsocket",
      socket,
    ]);
    t.after(async () => {
      if (server.exitCode === null) {
        server.kill();
        await once(server, "exit");
      }
    });
    const redis = (...args) => {
      const out = execFileSync(
        binary("redis-cli"),
        ["-s", socket, "--raw", ...args.map(String)],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      ).trim();
      if (/^(ERR|WRONGTYPE)/.test(out)) throw Error(out);
      return /^-?\d+$/.test(out) ? Number(out) : out;
    };
    for (let i = 0; i < 100; i++) {
      try {
        if (redis("PING") === "PONG") break;
      } catch {
        await delay(10);
      }
    }
    const totals = prizes.map(() => 0);
    let first;
    for (let i = 0; i < 250; i++) {
      const d = await draw(redis, "visitor" + i);
      first ??= d;
      totals[d.index]++;
    }
    assert.deepEqual(totals, [50, 50, 50, 50, 50]);
    assert.equal((await draw(redis, "extra")).error, "soldOut");
    assert.equal((await draw(redis, "visitor1")).error, "cooldown");
    redis("ZADD", "stock:" + first.index, 1, first.token);
    const { index, token } = await draw(redis, "extra");
    assert.equal(index, first.index);
    assert.equal(await bind(redis, first.token, prizes[index], "old"), 0);
    assert.equal(await bind(redis, token, prizes[(index + 1) % 5], "wrong"), 0);
    assert.equal(await bind(redis, token, prizes[index], "game1"), 1);
    redis("SET", "review:game1", "accepted");
    assert.equal(await bind(redis, token, prizes[index], "game2"), 0);
    const state = {
      ticket: "11111111-ABCD",
      prize: prizes[index],
      displayPrize: prizes[index],
      token,
      score: 100,
    };
    redis("SET", "game:game1", "old");
    assert.equal(await complete(redis, "game1", "old", state), 1);
    assert.equal(await complete(redis, "game1", "old", state), 0);
    assert.equal(redis("HGET", "deliveries", state.ticket), state.prize);
    assert.equal(
      await bind(redis, token, state.prize, "duplicate", "game1"),
      0,
    );
    assert.equal((await draw(redis, "extra2")).error, "soldOut");
  },
);

test("phone images must come from approved Apple hosts", () => {
  const url = "https://www.apple.com/images/test.png";
  assert.equal(officialImage(url), url);
  for (const u of [
    "https://www.apple.com.invalid/",
    "https://example.org/",
    "http://www.apple.com/test",
    "https://user@www.apple.com/test",
  ])
    assert.equal(officialImage(u), null);
});
