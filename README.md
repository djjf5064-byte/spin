# Spinly

Use Node 24, run `npm ci` and `npm run dev`. Run `node --test test/claims.test.mjs` for postal rules and simulated bot calls. Build with `npm run build` and serve with `npm start`.

Use fictional data. This demo has a client-side wheel and client-supplied prize. Do not use it to award real prizes. There is no SMS, payment or shipping integration.

- At `/`, spin first, then select Claim and choose an eligible location. Local mode simulates acceptance after six seconds. Vercel deployments check the IP country at selection. IP location is approximate and cannot verify residence. Postal rules check format only.
- At `/telegram-demo.html`, try both roles in one tab. Select the example prize before the location. The panel edits sample keywords and numbers for that tab only. Each request has a separate review card. Refreshing clears the preview. This page never contacts Telegram.
- For the main flow, edit sample values and formats in `app/countries.js`. The icons in `public/flags` use flag-icons under the MIT license in `flag-license.txt`, plus custom DOM and Réunion artwork.

## Optional Telegram test on Vercel

1. Open [BotFather](https://t.me/BotFather) and use `/newbot` to create a dedicated bot. Open the bot in a private chat and tap Start.
2. In a trusted local checkout with Node 24, put `TELEGRAM_BOT_TOKEN` in the ignored `.env.local` file. Never share the file or paste secrets into chat. Run `node --env-file=.env.local scripts/telegram.mjs id`. Send the displayed challenge to your bot from the intended admin account. The helper prints your numeric admin ID. This step requires a new bot without a webhook.
3. Generate a random webhook secret locally with `openssl rand -hex 32`. Add it to the same file as `TELEGRAM_WEBHOOK_SECRET`. Keep this value private.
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

Verify from an eligible location using fictional details and the consent checkbox. Each submission sends a private message to the admin. Only the configured admin can accept or decline. The server checks Vercel location again on submission. Keep Vercel's trusted location headers intact. Missing location or configuration blocks Telegram submissions.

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

After approval, the main page opens `/play`. The player checks all three tasks and enters the public username they used on the platform configured with `/page`. This is a separate manual review. The administrator gets the ticket, participant profile, organizer page, post and tasks in the private chat. Check the public activity and select Accept or Decline within 45 seconds. Only acceptance awards the first 10% and unlocks word entry. A decline or timeout allows resubmission on the same ticket. Spinly never requests a social password or login code. It does not independently verify account ownership or activity. The public username is included in the admin chat and is not persisted in the Redis game record. Local mode uses a sample checklist and simulated approvals. The separate admin preview at `/telegram-demo.html` simulates delivery reviews only.

The browser checks the displayed word before sending its normalized value for a server-side match. Mismatches never reach the organizer. The administrator reviews the configured game word, ticket, round and score. Each approval adds 2–5 points, excluding rolls that would leave 99 or exceed 100. No additional SMS or codes are needed.

A declined delivery or word review returns the player to the delivery form for the same prize. Resubmission creates a new ticket. Within the two-hour review session, an approved retry for the same prize and country resumes earned progress. Only the ticket reference, game key, country and prize are held in session storage for live play. Redis stores review state, progress and admin settings. Delivery details are not copied to the word game.
