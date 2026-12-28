# Save Some Cash

Give it a product and your area. Save Some Cash finds nearby shops, talks to them in their own language, bargains, and shows you the best price beside the online one. **Sarvam hears, thinks and speaks at every step.**

[Open Save Some Cash](https://save-some-cash.13-207-128-220.sslip.io/). Enter a product name or an Amazon or Flipkart link. Choose **Test as shopkeeper**. Allow microphone access and say hello for voice practice, or type a price when voice is offline. You can answer as Sharma Stores without ringing a shop. Try quoting a price, refusing a discount and offering a different size.

### Try it in 60 seconds

Press **Just tell us what you want** and type something like “I need a mixer grinder in Jayanagar”, or press the yellow microphone and say it in any of 11 languages. The helper finds the shops and shows a **Call these shops** button. Nobody is phoned until you press it. Shops take calls between 10 am and 8 pm IST. When the calls are over, it tells you the best price and the page compares every shop side by side.

Prefer a form? Choose **Try an example**, then **Find my shop**. **Read a bill or quote** reads a document. To try it without calling anyone, choose **Test as shopkeeper**, say hello and give a price. No code is needed.

![Save Some Cash search form with product, location, purchase details and price limits](docs/dashboard.png)

The homepage shows an example call and the four steps as animations. Shops and prices in them are made up and labelled as examples. Size, budget, call language and distance are under **Size, budget, language and distance**.

Open the homepage with `#sparx` at the end of the address to load the SPARX flip-flop example. The form stays editable. Opening the link does not start a search or a call.

Choose **Review call evidence** in a shop result to see measured speech response times and service events when available. An earlier quote is labelled when it wins over a later price. Typed practice identifies the entered quote. Expand **Activity** to see events received in this tab. Timings are measured at the service request or first response. Completed quotes show the extraction model when available. The transcript lets you check the terms.

## Sarvam is the whole call

A bargaining call is hard for a machine. The shopkeeper mixes Hindi and English, pauses mid-sentence, talks over you and says a price once. Sarvam does every AI step here: hearing, judging, replying, speaking and reading the result. Without a Sarvam key there is no voice call at all, only a typed, rule-based practice.

```mermaid
flowchart LR
  A[Shopkeeper speaks] --> B[Saaras v4<br/>words as they are said]
  B --> C[Sarvam Prism<br/>finished? on hold? a person?]
  B --> D[Sarvam 105B Conversations<br/>drafts the reply]
  C -->|go| E
  D --> E[Bulbul<br/>speaks the reply]
  E --> A
  B --> F[Sarvam 105B<br/>reads the finished call]
  F --> G[Price, stock, bill, warranty]
```

### One reply, step by step

1. **Saaras v4 listens** over a realtime socket, 100 ms of sound at a time. It is told which language the call is in, and told again the moment that changes. Prism works out from the shopkeeper's words which language they are speaking, so the caller switches when they do, or when they ask for it ("Hindi mein bolo"). ([stt.js](server/voice/stt.js))
2. **Prism and 105B Conversations start together.** The reply is drafted while Prism is still deciding whether the shopkeeper has finished, so no time is lost waiting. ([call.js](server/voice/call.js))
3. **Prism answers several questions in one request:** have they finished, did they ask us to hold and, early in the call, is this a person, a recording or another AI? It gets 350 ms. A confident "finished" means a 150 ms pause before replying, and an unsure one means up to 1.3 seconds. ([turns.js](server/voice/turns.js), [who.js](server/voice/who.js))
4. **Bulbul speaks sentence by sentence,** as phone-quality sound, while the rest of the reply is still being written. If the shopkeeper cuts in, it stops, and anything unsaid is thrown away. ([tts.js](server/voice/tts.js))
5. **Sarvam 105B reads the finished call** into fixed fields: stock, first price, final price, bill and warranty. A price counts only if the shop's own words carry it. ([hunt.js](server/hunt.js), [bargain.js](server/bargain.js))

**How fast:** in our 23 browser practice calls on 26 December, half of the 175 replies started within 0.4 seconds, and 75% within 0.55 seconds. That is from the moment speech recognition marks the end of speech to the first sound we send, so your own connection adds to it.

**What the models don't decide:** code picks each offer, and a sentence that quotes a rival price nobody gave is dropped before it reaches the voice.

### Every Sarvam product we use

| Product | What it does here | Code |
| --- | --- | --- |
| Saaras v4 | Hears the shopkeeper in real time and detects the language. | [Speech recognition](server/voice/stt.js) |
| Sarvam 105B Conversations | Writes each reply during the call, streamed word by word. | [Conversation requests](server/sarvam.js) |
| Sarvam Prism | Judges pauses, holds, recordings and bots during a call. Before it, picks the right kind of shop and ranks shops by how likely they are to sell the product. | [Turns](server/voice/turns.js), [who is speaking](server/voice/who.js), [shop search](server/hunt.js) |
| Bulbul v4 Flash and v3 | Speaks in all 11 languages: v4 Flash where it has a conversational voice for that language, v3 for the rest. | [Voice](server/voice/tts.js) |
| Sarvam 105B | Turns the finished conversation into prices, stock, bill and warranty. | [Result extraction](server/hunt.js) |
| Sarvam Dictate | Lets the buyer say what they need instead of typing it. | [Dictate route](server/index.js) |
| Managed Agents (Sarvam 105B) | Runs the shopping helper: a chat you can type or talk to instead of filling in the form. Its tools find shops, suggest products and read results. It can offer to call shops, never start a call. | [Shopping helper](server/chat.js) |
| Saaras v4, for clips | Hears what a visitor says to the helper, in any of the languages, and tells which one it was. | [Shopping helper](server/chat.js) |
| Language identification | Tells the language and the letters someone typed in, so “mujhe mixer chahiye” gets Hindi back in English letters. | [Shopping helper](server/chat.js) |
| EmbeddingGemma 2 | Matches a need, like “something to cook rice”, to products by meaning. | [Product suggestions](server/ideas.js) |
| Token Factory (Qwen 3.8 27B) | Names a product from a photo or screenshot. | [Product photo route](server/index.js) |
| Document AI | Reads product, price, GST and warranty from a bill, warranty card or quote. | [Document extraction](server/document.js) |
| Mayura | Translates a shop's quote and summary into the buyer's language. | [Translation route](server/index.js) |
| Bulbul v3 voiceover | Reads a quote aloud, to share on WhatsApp. | [Narration route](server/index.js) |

A buyer can simply say what they want (Managed Agents, Saaras, language identification, EmbeddingGemma) or speak a note (Dictate), snap a product (Token Factory), have shops bargained with in their own language (Saaras, Prism, 105B, Bulbul), check the bill (Document AI) and read or hear the answer in any of 10 Indian languages (Mayura, Bulbul).

## Problem

Comparing a listing with nearby shop prices takes time. The assistant asks shops about availability and price so buyers can compare their options.

## How it works

The caller can ask about optional accessories, pickup discounts and the requested quantity when relevant, and about installation only for things a shop fits, such as an AC or a washing machine. It does not assume extra charges.

For a first quote at least 95% of the fetched listing price, the Hindi caller can mention the listing and ask for a better price. Open a completed shop to review the discussion summary and transcript. A confirmed matching quote at or below your target ends the comparison before the next shop. You decide whether to buy.

When a shop lowers its quote for one item, the next shop can hear that revised price. A size question from the buyer alone does not create separate offers.

1. Enter a product, paste a listing or upload a photo next to the product field. Check the name and online price if available.
2. Enter an area or pincode, use your location or pick a spot on the map. Choose 2, 5 or 10 km and a call language. Browser practice only needs a product.
3. Type or **Dictate** what matters. You have 600 characters. For example, “Any UK size from 8 to 12 works” or “Ask about both automatic and semi-automatic machines.” Stop dictation and edit the text before searching. Sarvam Dictate sends up to 25 seconds of audio to Sarvam. Choose the call language first. The default for dictation is Hindi. Type if voice input fails.
4. An Amazon or Flipkart product link with a fetched price defaults to the listed price. Choose **Custom** to enter your own maximum. If the price cannot be fetched, enter a custom amount. Set **Target price** lower than the maximum if you enter both. Once a matching quote is at or below that price and within budget, the caller confirms it and stops negotiating. You decide whether to buy.
5. Choose **Find my shop**. Search progress appears alongside the map on wide screens and above it on phones. The list and map show only shops with phone numbers. Select a numbered pin to see the shop name and distance when available. For slippers and flip-flops, footwear sellers appear first by distance. Between 10 am and 8 pm IST, **Call** and **Call selected** phone real shops, up to three at a time, after you confirm. Outside those hours the same buttons start browser practice, with any number of listed shops in the order you tick them. **Play the shopkeeper yourself instead** starts it at any time. Choose **Test as shopkeeper** once. Each conversation starts after the previous one finishes. Use **Hang up** to advance or **Stop all** to cancel. No shop receives a phone call in this mode.
6. When the last call ends, a **Price comparison** table puts every shop side by side: first price, final price, how far it came down, bill and warranty, and the full conversation one click away.
7. Choose **Share on WhatsApp** for a matching quote. Review the comparison, translate it or create and download a Sarvam Bulbul voiceover. On supported devices, **Share audio** opens the system share sheet for WhatsApp. For a catalogue voiceover, enter a verified script in the catalogue field in the selected language. WhatsApp opens with the text for you to review. Expand a completed shop and choose **Translate quote & summary** to read the offer in your chosen Indian language. Review the transcript, final price, bill and warranty details. Quotes outside the limits or with unconfirmed specifications stay out of the best-price comparison. The buyer decides whether to order. The app does not pay or book purchases.

A shop returning a recent call can continue the conversation. Other incoming callers hear a short message.

When a shop quotes several variants together, the caller pauses bidding to keep each price with the right item. A disputed amount is excluded from the result unless the shop confirms it again. Check the transcript for the alternatives.

### Practise comparing offers

Each shop has a separate transcript in the conversation panel. The next shop can hear the best confirmed matching price from this practice round. A buyer’s unaccepted bid never counts. If voice is offline, type an in-stock quote for the requested item and choose **Send quote**. Select **Accept** to agree to the counteroffer. Text practice runs in the current tab and disappears on reload.

For example, with no tighter limit, if one seller quotes ₹294 and the next asks ₹300, the caller can ask for ₹290. A ₹280 stop threshold keeps the bid under ₹280. A cheaper quote never justifies raising the offer. A price comparison does not place an order.

### How the buyer negotiates

The caller uses short, varied acknowledgements only when relevant and asks whether delivery is available before asking its charge. The caller asks for a clear quote before bidding. It keeps sizes separate, respects a fixed price and uses an earlier matching offer only once. For background, see [Harvard’s advice on reciprocal concessions](https://www.pon.harvard.edu/daily/four-strategies-for-making-concessions/), the [Stanford CraigslistBargain example](https://github.com/stanfordnlp/cocoa/blob/master/craigslistbargain/README.md) and [the paper on separating strategy from dialogue](https://aclanthology.org/D18-1256/).

When a store or category link has no identifiable item, type the product name or paste a direct product page. Changing the product clears the previous shop list, item notes and price limits. The practice dialog shows the new name before the microphone starts.

### Languages

The call menu supports 11 languages: Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. Calls can use the local language, Hindi, English and a language selected by the buyer. The caller can switch within the available set. Dictation uses the chosen language or the browser language when Local language is selected.

## Architecture

The browser submits a search to the Node server. The server looks up shops and holds each conversation through Sarvam, as shown [above](#sarvam-is-the-whole-call). It stores the transcript and extracted quote for review. The server keeps API keys in its environment.

## Run locally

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

## Tests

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

See [agent setup](https://save-some-cash.13-207-128-220.sslip.io/agents) and the [OpenAPI description](https://save-some-cash.13-207-128-220.sslip.io/openapi.json). The MCP endpoint is `/mcp`. The JSON endpoint is `POST /api/v1/<tool>`. Use `find_shops`, `call_shops`, `get_search`, `get_conversation` and `list_calls`. Only `list_calls` requires authorization.

[Server setup](deploy/setup.sh) installs the app on Ubuntu. The [updater](deploy/update.sh) checks main every minute. It tests a candidate before switching versions and waits while a call or search is active.

## Limits and good calling

- Default outgoing shop hours are 10 am to 8 pm IST. A shop gets at most two outbound calls in a rolling 24-hour period. A verified request to stop calling blocks that number.
- The default allowance is 20 calls per 24 hours across the site, API and MCP, including callbacks. A visitor can have up to six shops called a day. Up to three shops can be queued or ringing. The default number of simultaneous phone calls is one on Vobiz and two on VoiceLink.
- Browser practice defaults to eight sessions per visitor and 40 total per day. The default search allowance is 200 per day across visitors. Calls have a four-minute limit. Registered testers have separate access for their own phones.
- The shopping helper takes up to 100 new chats a day across the site (`DAILY_CHATS`), and 30 messages a chat. It works under the same search and call limits as the website. Voice clips are sent to Sarvam to be understood and are not saved here.
- The caller identifies itself as an AI assistant when asked. It must use actual competing quotes and ask again if a price is unclear. Check the transcript before relying on a quote.
- Calls with shops and visitors' browser conversations are never recorded. Only tests the team starts, in the browser with a code or on their own phones, are recorded, in [recording.js](server/recording.js). Search details and transcripts are stored on the server, and the team reads them to improve the caller. An hourly cleanup removes all of it after seven days. Avoid entering payment details or personal contact information in the notes.

### Current status

Browser comparisons run one shop at a time. Voice practice uses the microphone and one practice session per shop. Text practice uses typed prices and a rule-based buyer.

Browser practice is available on the live site. Anyone can have shops called from it, within the limits above. Check the quoted model, total and availability with the seller before buying.

Practice results show the price captured from each seller, including quotes that still need a specification or budget check. The agent asks about additional charges when relevant to the item or raised in the conversation.
