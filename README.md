# Save Some Cash

The shop down the road is often cheaper than the app, but only if you ring around and bargain. Save Some Cash does the ringing.

Paste an Amazon or Flipkart link and your area. It finds the shops near you, phones them, speaks their language, checks stock, bargains, and shows you the best price it was really given, with every word of every call.

**Try it: https://save-some-cash.13-207-128-220.sslip.io** (free tries are limited each day)

Built for the Sarvam Year-End Hackathon, **Save More Money** track.

## How it works

1. **Product.** Reads the name and online price from the link.
2. **Place.** Type an area or pincode, use your location, or drop a pin. Maps and place search are open source: OpenStreetMap, Leaflet and Photon, no key needed.
3. **Shops.** Lists shops of the right kind inside your radius, with their phone number, website and place on the map.
4. **Round one.** Call them one by one, or all together, a couple at a time. Each call knows the online price and the best price another shop has already given.
5. **Round two.** Rings the runner-up back: "another shop said 67,000, can you beat it?"
6. **Result.** Best price, what you save, GST bill, warranty, and the transcript, readable in Roman letters.

Missed the call, or thought of a better price? The shop can ring back: the agent knows who they are and carries on from where the talk stopped. Any other caller hears one polite line.

No phone needed to try it: **play the shopkeeper** in the browser and let it bargain with you.

## What makes the call feel human

- **It answers fast.** The reply is written and voiced while we are still deciding whether you have finished. If you carry on, that draft is thrown away unheard.
- **It knows a pause from an ending.** Sarvam Prism judges each pause. "Price toh, matlab..." gets more time than "23,000."
- **"Haan" is not an interruption.** Listening noises don't stop it. Real words do, and it remembers only the part of its sentence you heard.
- **It waits when you say "ek minute".**
- **It knows when nobody is there.** Menus, hold queues, voicemail, call screeners and other bots are told apart from a shopkeeper by fixed phrases and Sarvam Prism. It presses the right key, waits quietly, asks a bot for a person, and starts afresh when someone real comes on.
- **It asks again when a price wasn't clear**, instead of guessing.
- **It follows you into another language** mid-call.
- **It doesn't lie.** Offers are worked out in code, and any sentence claiming a rival price that isn't real is dropped before it is spoken. Asked if it is an AI, it says yes.

## Sarvam inside

| Product | What it does here | Code |
| --- | --- | --- |
| Saaras v4 (realtime) | Hears the shopkeeper, code-mixed or not, written in Roman letters | [server/voice/stt.js](server/voice/stt.js) |
| Sarvam 105B Conversations | Writes each reply during the call | [server/sarvam.js](server/sarvam.js) |
| Sarvam 105B | Reads the finished call into stock, price, bill, warranty | [server/hunt.js](server/hunt.js) |
| Sarvam Prism | Has the speaker finished? Are we on hold? What kind of shop sells this? | [server/voice/turns.js](server/voice/turns.js) |
| Bulbul | The voice, streamed over a socket | [server/voice/tts.js](server/voice/tts.js) |

The location sets the languages of a call: the local one, Hindi and English (in Karnataka: Kannada, Hindi, English). The agent opens in the local one and follows the shopkeeper within that list.

Set up for Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Punjabi, Tamil and Telugu.

## Use it from your own AI agent

Everything the site does with shops is also a tool, over [MCP](https://modelcontextprotocol.io) or as plain JSON.

| Tool | What it does |
| --- | --- |
| `find_shops` | Product (or Amazon/Flipkart link) and area in, nearby shops out |
| `call_shops` | Rings the shops you pick and bargains. Needs an access key |
| `get_search` | How the calls are going, every price, the best one |
| `get_conversation` | Every word of one call |

- **MCP:** `https://save-some-cash.13-207-128-220.sslip.io/mcp` (HTTP, no session, works with the 2026-07-28 version and older clients)
- **JSON:** `POST /api/v1/<tool>`, described in [/openapi.json](https://save-some-cash.13-207-128-220.sslip.io/openapi.json)
- **Set-up for each app:** [/agents](https://save-some-cash.13-207-128-220.sslip.io/agents)

```bash
claude mcp add --transport http save-some-cash https://save-some-cash.13-207-128-220.sslip.io/mcp
```

Searching needs no key. Ringing real shops needs the operator code as `Authorization: Bearer <code>`, and agents get the same daily limits as everyone else. Code: [server/agents.js](server/agents.js).

## Run it

You need Node 22 or newer, Google Chrome, and a [Sarvam API key](https://indus.sarvam.ai).

```bash
git clone https://github.com/dummyvader46-design/save-some-cash && cd save-some-cash
npm install
cp .env.example .env        # put your SARVAM_API_KEY in it
git config core.hooksPath .githooks
npm start                   # http://localhost:8787
```

That gives you the shop search and "play the shopkeeper". Real phone calls also need a [Vobiz](https://vobiz.ai) or VoiceLink number (`PHONE_LINE` picks which), a public HTTPS address (`PUBLIC_HOST`), a `STREAM_KEY` and an `OPERATOR_CODE`. Set `TEST_PHONE` to your own number first: every call then rings you instead of a shop.

On Vobiz, `node scripts/vobiz.js` shows where the number's incoming calls go; `attach` sends them to this app and `restore` puts them back.

```bash
npm test                    # free: uses stand-ins for Sarvam and the phone line
```

## Make a test call

Hear the agent on your own phone, with you as the shopkeeper. Collaborators on this project need nothing else: open [Test call](https://github.com/dummyvader46-design/save-some-cash/actions/workflows/test-call.yml), press **Run workflow**, and your phone rings. Or, with the GitHub CLI:

```bash
npm run test-call -- "iPhone 16 128 GB" "Koramangala, Bengaluru"
```

It finds the shops and rings **you** in place of the first one, never the shop. GitHub signs a note saying who pressed the button and the server looks up that person's number, so no codes or keys are shared ([server/github.js](server/github.js)). Numbers live only in the server's `.env`, as `TESTERS=github-name:mobile, github-name:mobile`. One call per run, at any hour. The daily limits are for visitors, so testers have none.

A code is optional, and test calls from GitHub don't need one. It only lifts the visitor limits for that person on the website and for AI agents: `github-name:code:mobile`, with a code from `openssl rand -hex 24`. On the website, add `#team` to the address and enter it.

## Being a good caller

Calls go out only in shop hours, at most twice a day to a shop, up to 3 shops at a time and 20 calls a day (website, API and MCP together, counting shops ringing back), and never again to a shop that says "don't call". Only someone with the operator code can start real calls. Calls are not recorded; transcripts stay on the server and are deleted after a week.

## Deploying

[deploy/setup.sh](deploy/setup.sh) turns a fresh Ubuntu server into a running site with HTTPS. After that the server checks `main` every minute, builds and tests each new version in a separate folder, and swaps it in only if the tests pass and nobody is on a call ([deploy/update.sh](deploy/update.sh)). GitHub holds no server login and no keys.
