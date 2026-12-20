import { randomUUID, randomInt } from "node:crypto";
import { prizes } from "../../countries.js";

export function officialImage(value) {
  if (!value || !URL.canParse(value)) return null;
  const u = new URL(value);
  return u.protocol === "https:" &&
    !u.username &&
    !u.password &&
    !u.port &&
    [
      "www.apple.com",
      "store.storeimages.cdn-apple.com",
      "store.storeimages.apple.com",
    ].includes(u.hostname)
    ? u.href
    : null;
}
export const quantity = 50;
export function campaign(env) {
  const organizer = env.SPINLY_ORGANIZER?.trim();
  const rules = env.SPINLY_RULES_URL;
  const support = env.SPINLY_SUPPORT_EMAIL;
  const model = env.SPINLY_FOLD_MODEL?.trim();
  if (
    env.SPINLY_FULFILLMENT !== "manual" ||
    !organizer ||
    !model ||
    model.length > 32 ||
    !rules?.startsWith("https://") ||
    !URL.canParse(rules) ||
    !/^\S+@\S+\.\S+$/.test(support || "")
  )
    return null;
  return { organizer, rules, support, model, quantity };
}

// Each server-issued token reserves one unit for ten minutes. Completed
// reservations stay in the set permanently. A dedicated Redis DB holds one giveaway.
const stock = prizes.map((_, i) => "stock:" + i);
const drawScript = `
if redis.call('EXISTS',KEYS[1])==1 then return -2 end
for i=2,#KEYS do
 local k=KEYS[i]
 redis.call('ZREMRANGEBYSCORE',k,'-inf',ARGV[1])
 if redis.call('ZCARD',k)<tonumber(ARGV[2]) then
  redis.call('ZADD',k,tonumber(ARGV[1])+600000,ARGV[3])
  redis.call('SET',KEYS[1],1,'EX',600)
  return i-2
 end
end
return -1`;
export async function draw(redis, ip) {
  const shuffled = stock.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const token = randomUUID();
  const index = await redis(
    "EVAL",
    drawScript,
    1 + stock.length,
    "draw:" + ip,
    ...shuffled,
    Date.now(),
    quantity,
    token,
  );
  return index < 0
    ? { error: index === -2 ? "cooldown" : "soldOut" }
    : { token, index: stock.indexOf(shuffled[index]) };
}
const bindScript = `
local expiry=tonumber(redis.call('ZSCORE',KEYS[1],ARGV[1]) or 0)
if expiry<=tonumber(ARGV[2]) or expiry==math.huge then return 0 end
local old=redis.call('GET',KEYS[2])
if old then
 local decision=redis.call('GET','review:'..old)
 if decision=='pending' then return 0 end
 if decision=='accepted' and old~=ARGV[4] then return 0 end
end
redis.call('ZADD',KEYS[1],tonumber(ARGV[2])+7300000,ARGV[1])
redis.call('SET',KEYS[2],ARGV[3],'EX',7300)
return 1`;
export async function bind(redis, token, prize, game, retry) {
  if (typeof token !== "string" || !/^[a-f0-9-]{36}$/.test(token)) return false;
  return await redis(
    "EVAL",
    bindScript,
    2,
    stock[prizes.indexOf(prize)],
    "owner:" + token,
    token,
    Date.now(),
    game,
    retry || "",
  );
}

const completeScript = `
if redis.call('GET',KEYS[1])~=ARGV[1] or redis.call('GET',KEYS[2])~=ARGV[2] then return 0 end
local expiry=tonumber(redis.call('ZSCORE',KEYS[3],ARGV[3]) or 0)
if expiry<=tonumber(ARGV[4]) or expiry==math.huge then return 0 end
redis.call('ZADD',KEYS[3],'+inf',ARGV[3])
redis.call('HSET',KEYS[4],ARGV[5],ARGV[6])
redis.call('SET',KEYS[1],ARGV[7],'EX',7200)
return 1`;
export async function complete(redis, game, raw, state) {
  return redis(
    "EVAL",
    completeScript,
    4,
    "game:" + game,
    "owner:" + state.token,
    stock[prizes.indexOf(state.prize)],
    "deliveries",
    raw,
    game,
    state.token,
    Date.now(),
    state.ticket,
    state.displayPrize,
    JSON.stringify(state),
  );
}
