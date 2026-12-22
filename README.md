# Spinly

Use Node 24, run `npm ci` and `npm run dev`. Run `node --test test/claims.test.mjs` for postal rules and simulated bot calls. Build with `npm run build` and serve with `npm start`.

After a successful private /panel exchange, a deployment with SPINLY_FULFILLMENT unset or off offers a points-only challenge. No address is collected and no stock or dispatch records are created. New players enter a first name or nickname and an optional favorite game, review the details and consent to sending them to the private admin chat. The social checklist unlocks the first 10% after manual approval. If the links are missing, the checklist waits for the organizer to set /page and /post. Existing word rounds continue. Manual fulfillment retains the separate giveaway flow below.

## Private setup for spinly-spin.vercel.app

1. Run `npm run setup:private` in a new checkout. It creates an ignored, owner-only `.env.local` with a random webhook secret, and preserves an existing file. This file is local to this workspace. Keep credentials out of chat, commits, screenshots and shared snapshots. Anyone with shell access as the workspace owner can read it.
2. Enter your dedicated bot token, numeric private chat ID, and Upstash REST settings as described below. Set `SPINLY_REVIEW=telegram`, leaving `SPINLY_FULFILLMENT=off` during testing. Run `npm run setup:check` for a local configuration check.
3. Vercel does not receive ignored files through Git. Either use its dashboard or supply a scoped `VERCEL_TOKEN`, `VERCEL_PROJECT_ID` and optional `VERCEL_TEAM_ID` in the private file and run `npm run setup:vercel`. The command checks the current production alias and upserts the app variables for Production. It does not upload the Vercel token or project credentials. Empty optional fields do not clear existing values. Remove the Vercel token from the file after use.
4. Redeploy Production. The production build on djjf5064-byte/spin checks the private admin chat and registers the webhook on spinly-spin.vercel.app using the Vercel secrets. It refuses to replace a different webhook. Check the build logs or `/telegram-setup.json` for the build-time registration outcome. The manual fallback is `npm run setup:telegram`. Confirm `/panel` works in the private Telegram chat. Set the social page and post before opening the campaign.

## Manual fulfillment

Set `SPINLY_ORGANIZER`, `SPINLY_SUPPORT_EMAIL`, `SPINLY_RULES_URL` (public HTTPS terms and privacy notice), and `SPINLY_FOLD_MODEL` (exact confirmed product name, maximum 32 characters). The supplied foldable illustration is a concept. To display authorized official Apple images, set `SPINLY_FOLD_IMAGE` and `SPINLY_PRO_IMAGE` to direct HTTPS image URLs on www.apple.com, store.storeimages.apple.com or store.storeimages.cdn-apple.com. Verify the prize names, images and actual stock before activation. Only then set `SPINLY_FULFILLMENT=manual`, sync and redeploy. Missing required campaign settings block manual entry.

- Publish the eligibility terms, task requirements, timing, shipping arrangements, data recipients and retention policy. Participants consent before sending their delivery details to the organizer's private Telegram chat. All tasks are free.
- Use one dedicated, persistent, non-evicting Redis database for this giveaway. Each of five prizes starts with 50 units. A live spin randomly selects among available prize types and holds one unit for ten minutes. One draw per network IP per ten minutes is a rate limit, not identity verification. Administrators must check duplicate participants before approval.
- The request reserves the unit through a two-hour challenge. Unfinished holds expire. The server records completed tickets in the dispatch queue when the final approval is processed on the active play page. Keep the page open through 100%. Review delivery details, social tasks and word approvals within their 45-second windows.
- Use `/deliveries` in the private admin chat. Match the ticket to its original delivery review for the address, requested color and notes. Arrange shipping yourself and use `/sent TICKET` after dispatch. This removes the queue entry without replenishing the awarded stock. The queue stores ticket and prize only. Keep the original message until fulfillment, and delete personal information in accordance with the published retention policy.
- Run `npm test` for mock checks. Set `REDIS_BIN_DIR` to a directory containing redis-server and redis-cli to include the isolated 250-unit inventory test.

- At `/`, spin first, then select Claim and choose an eligible location. Eligibility uses the selected country or region. IP geolocation does not override it. Postal rules check format only. The organizer must check residence during review.
- For the main flow, edit postal formats in `app/countries.js`. The icons in `public/flags` use flag-icons under the MIT license in `flag-license.txt`, plus custom DOM and Réunion artwork.

## Telegram setup on Vercel

1. Open [BotFather](https://t.me/BotFather) and use `/newbot` to create a dedicated bot. Open the bot in a private chat and tap Start.
2. In a trusted local checkout with Node 24, run `npm run setup:private` and put `TELEGRAM_BOT_TOKEN` in the ignored `.env.local` file. Never share the file or paste secrets into chat. Run `node --env-file=.env.local scripts/telegram.mjs id`. Send the displayed challenge to your bot from the intended admin account. The helper prints your numeric admin ID. This step requires a new bot without a webhook.
3. Use the generated `TELEGRAM_WEBHOOK_SECRET` from the private setup file. Keep this value private.
4. Create a dedicated [Upstash Redis database](https://console.upstash.com/) and copy its REST URL and REST token. In Vercel, import the repository with the Next.js preset and add these six server-only variables under **Settings → Environment Variables** for Production.

| Variable | Value |
| --- | --- |
| `SPINLY_REVIEW` | `telegram` |
| `TELEGRAM_BOT_TOKEN` | BotFather token |
| `TELEGRAM_ADMIN_ID` | Numeric ID from step 2 |
| `TELEGRAM_WEBHOOK_SECRET` | Same secret as step 3 |
| `UPSTASH_REDIS_REST_URL` | Redis HTTPS REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Redis read/write REST token |

5. Deploy or redeploy. Telegram needs a public HTTPS endpoint. From your local checkout run the command below with your actual production origin. It registers `/api/claims` for messages and callbacks and refuses to replace a webhook pointing elsewhere.

```sh
node --env-file=.env.local scripts/telegram.mjs connect https://YOUR-DOMAIN
```

6. Send `/panel` in the private chat. Under Social tasks set the page and post before testing. If the panel does not respond, verify that the deployment accepts public webhook requests and the admin ID and secret match.

Use a separate deployment, bot and Redis database for end-to-end testing with fictional data. Live draws reserve real stock. Each submission sends a private message to the admin. Only the configured admin can accept or decline. The server rejects missing or unlisted countries and checks the postal format for the selected location before sending a request.

Redis stores a temporary status, a ticket deduplication key for one day and an IP hash for 15 seconds to limit repeated sends. Delivery information remains in the Telegram chat per its retention settings. The 45-second popup timeout does not delete messages. Set an appropriate chat auto-delete policy before testing.

## Telegram admin panel

When upgrading an existing webhook, update its allowed updates to include both messages and callbacks as shown above. Use the configured administrator's private chat. Type `/panel` to choose Social tasks or Country words. The buttons prompt for replies. Changes persist in Redis across deployments. No bot token belongs in chat.

| Command example | Effect |
| --- | --- |
| `/social` | Inspect the current checklist and its edit buttons |
| `/page instagram @example` | Change the platform and handle. Changing either clears the old post |
| `/post https://www.instagram.com/p/example/` | Set a direct post link on the configured platform. Update this manually for each new post |
| `/title Get your first 10%` | Edit the checklist heading |
| `/intro Complete the three tasks below.` | Edit the introduction |
| `/rule1 Subscribe to our page` | Change the first task, which links to the page |
| `/rule2 Repost our latest post` | Change the second task, which links to the post |
| `/rule3 Tag a friend on the post` | Change the third task, which links to the post |
| `/button Confirm all three` | Change the confirmation label |
| `/clear rule1` | Reset a field to its default |
| `/words` | Select any of the 12 locations or the global default |
| `/word all SUN MOON` | Set the fallback rotation |
| `/word fr ÉTOILE` | Display one custom word every round in France |
| `/word be LUNE SOLEIL MER` | Cycle through three words in Belgium |
| `/reset be` | Remove the Belgian override |
| `/reset all` | Restore the built-in fallback |

Supported platform names are instagram, facebook, tiktok, x (or twitter), youtube and threads. Use the page handle without a URL. Provide both page and post before enabling live reviews. Use plain text for labels, and one to fifty space-separated game words with up to twenty letters each. Country overrides take priority. The app checks for updates on focus and every 12 seconds while idle. Submissions also recheck the current rules or word. Pending reviews keep the original word.

## Progress and retries

After approval, the main page opens `/play`. The player checks all three tasks and enters the public username they used on the platform configured with `/page`. This is a separate manual review. The administrator gets the ticket, participant profile, organizer page, post and tasks in the private chat. Check the public activity and select Accept or Decline within 45 seconds. Only acceptance awards the first 10% and unlocks word entry. A decline or timeout allows resubmission on the same ticket. Spinly never requests a social password or login code. It does not independently verify account ownership or activity. The public username is included in the admin chat and is not persisted in the Redis game record.

The browser checks the displayed word before sending its normalized value for a server-side match. Mismatches never reach the organizer. The administrator reviews the configured game word, ticket, round and score. Each approval adds 2–5 points, excluding rolls that would leave 99 or exceed 100. No additional SMS or codes are needed.

A declined delivery or word review returns the player to the delivery form for the same prize. Resubmission creates a new ticket. Within the two-hour review session, an approved retry for the same prize and country resumes earned progress. Only the ticket reference, game key, country and prize are held in session storage for live play. Redis stores review state, progress and admin settings. Delivery details are not copied to the word game.
