# Save Some Cash

Save Some Cash helps shoppers in India compare online prices with quotes from nearby shops by calling about stock, specifications and discounts.

[Open Save Some Cash](https://save-some-cash.13-207-128-220.sslip.io/). Enter a product name or an Amazon or Flipkart link. Choose **play the shopkeeper**, allow microphone access and say hello. You can answer as Sharma Stores without ringing a shop. Try quoting a price, refusing a discount and offering a different size.

![Save Some Cash search form with product, location, purchase details and price limits](docs/dashboard.png)

Choose **How it works** for a quick walkthrough. The questions below the form explain practice calls, purchases and transcript storage.

## How it works

1. Paste a listing or type a product. Check the name and online price if available.
2. Enter an area or pincode, use your location or pick a spot on the map. Choose 2, 5 or 10 km and a call language. Browser practice only needs a product.
3. Type or **Dictate** what matters. You have 600 characters. For example, “Any UK size from 8 to 12 works” or “Ask about both automatic and semi-automatic machines.” Stop dictation and edit the text before searching. Dictation uses browser speech recognition where available. The browser may send audio to its speech service.
4. Enter any firm minimum and maximum in whole rupees. **Alert me below** flags a matching, in-stock quote strictly below that amount on the dashboard. Use these fields for price rules. Use the notes for product details and preferences. If you change the instructions after searching, run **Find shops** again before calling.
5. Choose **Find shops** to see nearby stores. Tick up to three shops across pages and choose **Call selected**. Review the names before confirming. **Clear** resets the selection. You can also call one shop directly or use the suggested batch. An operator code is required to ring them. The caller checks the store name, asks about the requirements and negotiates using available quotes. It may call the runner-up back to ask for a better price.
6. Review the transcript, final price, bill and warranty details. Quotes outside the limits or with unconfirmed specifications stay out of the best-price comparison. The buyer decides whether to order. The app does not pay or book purchases.

A shop returning a recent call can continue the conversation. Other incoming callers hear a short message.

![Two sample shops selected for a call](docs/shops.png)

When a shop quotes several variants together, the caller pauses bidding to keep each price with the right item. A disputed amount is excluded from the result unless the shop confirms it again. Check the transcript for the alternatives.

## Languages

The call menu supports 10 languages: Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Punjabi, Tamil and Telugu. Calls can use the local language, Hindi, English and a language selected by the buyer. The caller can switch within the available set. Dictation uses the chosen language or the browser language when Local language is selected.

## Sarvam products

| Product | Use | Code |
| --- | --- | --- |
| Saaras v4 | Transcribes the shopkeeper's speech in real time using Roman letters. | [Speech recognition](server/voice/stt.js) |
| Sarvam 105B Conversations | Generates replies during the call. | [Conversation requests](server/sarvam.js) |
| Sarvam 105B | Extracts prices, stock, specification matches, bill and warranty details from the transcript. | [Result extraction](server/hunt.js), [API client](server/sarvam.js) |
| Sarvam Prism | Classifies shops, checks pauses and detects automated phone systems. | [Shop search](server/hunt.js), [turns](server/voice/turns.js), [call screening](server/voice/who.js), [API client](server/sarvam.js) |
| Bulbul v4 Flash and v3 | Streams speech using the default voice configuration. | [Speech synthesis](server/voice/tts.js) |

## Setup

Install Git, Node.js 22 or newer, npm and Google Chrome. Run these commands in a terminal.

```sh
git clone https://github.com/dummyvader46-design/save-some-cash.git
cd save-some-cash
npm ci
cp .env.example .env
git config core.hooksPath .githooks
npm start
```

Open `http://localhost:8787`. The form loads without credentials. Leave the terminal running. Use Ctrl+C to stop the server. For voice practice, set `SARVAM_API_KEY` in `.env`, restart the server and allow microphone access. Set `CHROME_PATH` if the shop search cannot find Chrome. For the optional Google Places search provider, see `STORE_SOURCE` and `GOOGLE_PLACES_KEY` in `.env.example`.

Run `npm test` from the project directory. The tests use stand-ins for voice and phone services. Run `npm run check:secrets` before pushing.

### Phone setup

Set `PUBLIC_HOST` to the public HTTPS host and configure `STREAM_KEY`, `OPERATOR_CODE` and `PHONE_LINE`. For Vobiz set `VOBIZ_AUTH_ID`, `VOBIZ_AUTH_TOKEN` and `VOBIZ_NUMBER`. For VoiceLink set `VOICELINK_API_TOKEN` and `VOICELINK_NUMBER`. Set `TEST_PHONE` to your own number before testing. It redirects outgoing shop calls to you.

On Vobiz, `node scripts/vobiz.js` shows the incoming call route. The `attach` and `restore` arguments change and restore it. Collaborators signed in with the GitHub CLI and configured in `TESTERS` can use `npm run test-call -- "men's slippers" "Koramangala, Bengaluru"` to ring their own registered phone.

### Learn from past calls

A team member with a code can ask their AI assistant to review earlier calls. Connect it once, and keep the code out of the chat:

```sh
claude mcp add --transport http save-some-cash https://save-some-cash.13-207-128-220.sslip.io/mcp --header "Authorization: Bearer YOUR_CODE"
```

Then say: "Read my last 5 test calls and tell me what to improve." It uses `list_calls` and `get_conversation`, which include reply times and a link to each test's recording. The same list, with a player, is at `/calls`. To be recorded in the browser, open the site with `#team` at the end of the address and enter the code first. A code goes in the server's `TESTERS` as `github-name:code:mobile`.

### API and deployment

See [agent setup](https://save-some-cash.13-207-128-220.sslip.io/agents) and the [OpenAPI description](https://save-some-cash.13-207-128-220.sslip.io/openapi.json). The MCP endpoint is `/mcp`. The JSON endpoint is `POST /api/v1/<tool>`. Use `find_shops`, `call_shops`, `get_search`, `get_conversation` and `list_calls`. Calling and `list_calls` require authorization.

[Server setup](deploy/setup.sh) installs the app on Ubuntu. The [updater](deploy/update.sh) checks main every minute. It tests a candidate before switching versions and waits while a call or search is active.

## Responsible calling

- Default outgoing shop hours are 10:30 am to 8:30 pm IST. A shop gets at most two outbound calls in a rolling 24-hour period. A verified request to stop calling blocks that number.
- The default allowance is 20 calls per 24 hours across the site, API and MCP, including callbacks. Up to three shops can be queued or ringing. The default number of simultaneous phone calls is one on Vobiz and two on VoiceLink.
- Browser practice defaults to eight sessions per visitor and 40 total per day. The default search allowance is 200 per day across visitors. Calls have a four-minute limit. Registered testers have separate access for their own phones.
- The caller identifies itself as an AI assistant when asked. It must use actual competing quotes and ask again if a price is unclear. Check the transcript before relying on a quote.
- Calls with shops and visitors' browser conversations are never recorded. Only tests the team starts, in the browser with a code or on their own phones, are recorded, in [recording.js](server/recording.js). Search details and transcripts are stored on the server, and the team reads them to improve the caller. An hourly cleanup removes all of it after seven days. Avoid entering payment details or personal contact information in the notes.

## Current status

Browser practice is available on the live site. The site is in test-phone mode. Real shop calling is still being tested. Check the quoted model, total and availability with the seller before buying.
