# Save Some Cash

**An AI that phones the shops near you and bargains, so you don't have to.**

Tell it what you want and where you are. It finds local shops, rings them, talks to the shopkeeper in their own language, pushes the price down, and puts every offer next to the online price. You use it on a website, by voice, from code, or by giving it to your own AI agent.

### [Try it live](https://save-some-cash.13-207-128-220.sslip.io/) · [Watch the demo](https://save-some-cash.13-207-128-220.sslip.io/demo) · [Give it to your AI agent](https://save-some-cash.13-207-128-220.sslip.io/agents)

[![A tag for the online price hangs beside a lower tag from a local shop. The gap between them is a block of amber glass marked ₹4,900](docs/price-gap.jpg)](https://save-some-cash.13-207-128-220.sslip.io/demo)

## Watch the demo

**https://save-some-cash.13-207-128-220.sslip.io/demo**

Two minutes, with sound. A street of small shops goes dark as shopping moves online. Then you ask for a phone, the AI finds three shops, rings them, bargains in Hindi and shows you the best price, and the street lights up again. The voice speaks Hinglish and the words on screen are in English. You can also press the picture above.

*Shops, prices and conversations in the pictures on this page are examples.*

**On this page:** [Watch the demo](#watch-the-demo) · [Why it exists](#why-it-exists) · [What it does for you](#what-it-does-for-you) · [Five ways to use it](#five-ways-to-use-it) · [Give it to Claude, Muse or your own agent](#2-give-it-to-your-ai-agent-mcp) · [API](#4-plain-api-from-any-code) · [What makes it different](#what-makes-it-different) · [Sarvam inside](#sarvam-is-the-whole-call) · [Run it yourself](#run-locally) · [Limits](#limits-and-good-calling)

## Why it exists

**The best price is often one you can't see.** An online price sits on a page, so everyone compares it. A shop's price is different. It depends on who asks, how they ask and what the shop wants to clear this week. There may be old stock, a festival offer, or a little room for someone ready to buy today. None of that is on a website. You find out only if you ring up and ask.

**Hardly anyone rings up.** You would have to look up five numbers, make five calls, ask the same thing five times, haggle in a language you may not speak well, and write it all down. So people press *Buy now*, and the shop two streets away never hears that a customer was looking.

Save Some Cash takes that last bit of trouble away.

### An example

You want an iPhone 16. Online it is ₹69,900.

| Shop | First price | After bargaining | Against online |
| --- | --- | --- | --- |
| **City Home** | ₹68,000 | **₹65,000** | **₹4,900 less** |
| Gupta Stores | ₹68,900 | ₹66,000 | ₹3,900 less |
| Sharma Electronics | ₹68,500 | ₹67,000 | ₹2,900 less |

You sent one message. You didn't make a single call, and you can collect it today from a shop nearby, with a bill. *These shops and figures are made up to show how it works. Real savings depend on the product, the shop and the day, and sometimes online is cheaper. It tells you that too.*

### Good for you, good for the shop

- **You** see prices you would never have found, without an awkward call.
- **The shop** gets a real enquiry from someone nearby who is ready to buy. It pays nothing, lists nothing and installs nothing. It just answers the phone, as it always has.
- **The neighbourhood** keeps more of the money. A shop can lose a sale just because asking it takes effort, even when its price is good. Take away the effort and it is back in the running.

## What it does for you

- **Finds the shops.** Real nearby shops with phone numbers, ranked by how likely they are to sell what you want.
- **Rings them and bargains.** Pick up to three shops and it rings them one after another. It asks if the item is in stock, gets a price, asks for a better one, and uses one shop's real offer to get a better one from the next.
- **Speaks their language.** Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu, in everyday words, not textbook ones. If the shopkeeper switches language, so does the AI.
- **Checks what matters.** The right model and size, GST bill, warranty, delivery.
- **Shows its work.** First price, final price, how far it came down, and every word of each call.
- **Never buys, never pays, never makes up a price.** You decide.

| It finds the shops and asks before calling | You read each call as it happens |
| --- | --- |
| ![The shopping helper has found three shops and shows a button, Call these 3 shops](docs/helper.jpg) | ![A call in Hindi, line by line, beside the list of shops being called](docs/call.jpg) |

![Price comparison table: three shops with first price, final price, amount bargained off, bill and warranty](docs/comparison.jpg)

## Five ways to use it

| | Way | Best for | What you need |
| --- | --- | --- | --- |
| 1 | [Website: talk, type or fill in the form](#1-on-the-website) | Anyone | A browser |
| 2 | [Your own AI agent, over MCP](#2-give-it-to-your-ai-agent-mcp) | Claude, Muse, Cursor and other assistants | One web address |
| 3 | [An agent that shops while you do something else](#3-hand-over-the-whole-job) | Hands-off buying research | The same address |
| 4 | [Plain API](#4-plain-api-from-any-code) | Apps, scripts, bots | `curl` or any language |
| 5 | [Play the shopkeeper](#5-play-the-shopkeeper) | Trying it without ringing anyone | A microphone, or just type |

No sign-up and no key for any of them.

### 1. On the website

Open **[Save Some Cash](https://save-some-cash.13-207-128-220.sslip.io/)**.

1. Press **Just tell us what you want** and type *"I need a mixer grinder in Jayanagar"*. Or press the yellow microphone and say it in any of the 11 languages.
2. The helper finds the shops and shows a **Call these shops** button. **Nobody is phoned until you press it.**
3. Watch each call as it happens, word by word.
4. Get the best price, and a table with every shop side by side.

Shops are called between 10 am and 8 pm IST.

**Not sure what to buy?** Ask it *"What's good for cooking rice?"* and it suggests products.

**Prefer a form?** Fill in the product and area below the helper. You can also:

- paste an Amazon or Flipkart link, and it uses that price to bargain against
- upload a photo of the product
- set a target price, and it stops as soon as a shop agrees to it
- add what matters: size, colour, budget, "ask if they can deliver today"
- read a bill or quote, to pull out price, GST and warranty
- share the result on WhatsApp, translated or as a voice note

### 2. Give it to your AI agent (MCP)

**Save Some Cash is headless.** The website is only one way in. Everything it does is also a set of tools that any AI agent can use, so the assistant you already talk to gets a new power: **it can pick up the phone and bargain for you.**

The address:

```text
https://save-some-cash.13-207-128-220.sslip.io/mcp
```

It speaks MCP over HTTP, the standard way to give an AI assistant new tools. No login or key is needed.

**Claude Code.** Run this once:

```sh
claude mcp add --transport http save-some-cash https://save-some-cash.13-207-128-220.sslip.io/mcp
```

**Claude (web or desktop app).** Open the settings, find **Connectors**, add a custom connector and paste the address. Leave the login fields empty.

**Muse and other chat assistants.** Paste this into the chat:

```text
Build me a custom connector for this MCP server: https://save-some-cash.13-207-128-220.sslip.io/mcp
It uses HTTP. Finding shops needs no login.
```

**Cursor and other apps with a settings file.** Add this:

```json
{
  "mcpServers": {
    "save-some-cash": {
      "type": "http",
      "url": "https://save-some-cash.13-207-128-220.sslip.io/mcp"
    }
  }
}
```

**Your own agent.** Point any MCP client library at the address, or use the [API](#4-plain-api-from-any-code).

Menus differ between apps and change over time. If yours takes a "remote" or "HTTP" MCP server, this address is all it needs.

**Then just ask:**

> Find me an iPhone 16 near Koramangala and see who'll go below the online price.

> Here's an Amazon link for a mixer. Check shops within 5 km of 560041. Tell me which ones you'd call before you call them.

> Read me what the second shop said. Did they agree to give a bill?

**The tools it gets:**

| Tool | What it does | Rings anyone? |
| --- | --- | --- |
| `find_shops` | Takes a product or link and an area. Returns nearby shops. | No |
| `call_shops` | Phones up to three shops you pick, and bargains. | **Yes, real shops** |
| `get_search` | How the calls are going, every price, and the best one. Can wait for up to 25 seconds. | No |
| `get_conversation` | Every word of one call. | No |
| `list_calls` | Past calls, for our team only. Needs a code. | No |

The tools tell your agent that `call_shops` disturbs real people and that it should show you the shops and get your yes first. Keep your assistant's own "ask before using a tool" setting on for that one.

### 3. Hand over the whole job

Because these are ordinary tools, your agent can mix them with everything else it can do. Some ideas:

- **Moving house.** *"Here's my list: a fridge, a washing machine and a gas stove. Find the best local price for each near HSR Layout. Show me the shops before you call."*
- **Before you press Buy now.** *"I'm about to order this. Check if any shop nearby will beat it."*
- **For your parents.** *"Amma needs a pressure cooker in Madurai. Call in Tamil, and find one she can collect today."*
- **With your calendar.** *"Get me the best price, then put the pick-up in my calendar for Saturday."* Your assistant needs its own calendar tool for this.

A good instruction to give an agent once:

```text
When I want to buy something in India, use save-some-cash before I pay online.
Find the shops first and show me the list. Ring them only after I say yes.
Then tell me the best price, how much less it is than online, and whether they
give a bill and warranty. Never tell me a price that isn't in the results.
```

### 4. Plain API, from any code

Every tool is also a web address that takes and returns JSON: `POST /api/v1/<tool>`. The full description is in [openapi.json](https://save-some-cash.13-207-128-220.sslip.io/openapi.json).

**Find shops.** This rings nobody.

```sh
curl https://save-some-cash.13-207-128-220.sslip.io/api/v1/find_shops \
  -H 'content-type: application/json' \
  -d '{"product": "iPhone 16 128 GB", "area": "Koramangala, Bengaluru", "online_price": 69900}'
```

You get a `search_id` and a list of shops, each with a `shop_id`, name, distance, rating and phone number. Optional: `radius_km` (1 to 15) and `language`.

**Call the ones you like.** This rings real shops, so ask the person first.

```sh
curl https://save-some-cash.13-207-128-220.sslip.io/api/v1/call_shops \
  -H 'content-type: application/json' \
  -d '{"search_id": "SEARCH_ID", "shop_ids": ["SHOP_1", "SHOP_2"]}'
```

It answers at once, while the calls carry on.

**Check how it went.** Repeat while `state` is `calling`.

```sh
curl https://save-some-cash.13-207-128-220.sslip.io/api/v1/get_search \
  -H 'content-type: application/json' \
  -d '{"search_id": "SEARCH_ID", "wait_seconds": 25}'
```

When it is done, `best` holds the winner (example figures):

```json
{
  "state": "finished",
  "online_price": 69900,
  "best": { "shop": "City Home", "price": 65000, "saved_vs_online": 4900, "bargained_off": 3000 }
}
```

**Read a call** with `get_conversation`, sending `search_id` and `shop_id`.

### 5. Play the shopkeeper

Want to see it haggle without ringing anyone? On the website, enter a product and choose **Test as shopkeeper**. Say hello, name a price, refuse a discount, offer a different size, and see how it copes. No microphone? Type your price instead.

Opening the site with `#sparx` at the end of the address fills in a ready example. It doesn't start a search or a call.

## What makes it different

Price comparison sites compare prices that are already published. Save Some Cash gets the ones that aren't.

| | Price comparison site | Ringing round yourself | Save Some Cash |
| --- | --- | --- | --- |
| Finds prices that aren't online | No | Yes | **Yes** |
| Bargains | No | If you're up for it | **Yes** |
| Speaks the shopkeeper's language | No | If you do | **11 languages** |
| Your effort | Low | High | **One message** |
| Shop has to sign up | Often | No | **No** |
| Your AI agent can use it | Rarely | No | **Yes, MCP and API** |
| You can check what was said | No | From memory | **Every word** |

- **It works with the shops there are.** The shop needs a phone and nothing else.
- **It acts, not just answers.** Most assistants can tell you *about* prices. This one goes and gets you a better one.
- **It plays fair.** It says it is an AI when asked. It only mentions a rival price that a shop really gave. If a shop asks not to be called, it isn't called again.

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
| Bulbul v4 Flash | Speaks in all 11 languages, in one voice, so it stays the same person when the language changes mid-call. | [Voice](server/voice/tts.js) |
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

## Details for the curious

### What the caller does

The caller can ask about optional accessories, pickup discounts and the requested quantity when relevant, and about installation only for things a shop fits, such as an AC or a washing machine. It does not assume extra charges.

For a first quote at least 95% of the fetched listing price, the Hindi caller can mention the listing and ask for a better price. Open a completed shop to review the discussion summary and transcript. A confirmed matching quote at or below your target ends the comparison before the next shop. You decide whether to buy.

When a shop lowers its quote for one item, the next shop can hear that revised price. A size question from the buyer alone does not create separate offers.

### The form, step by step

1. Enter a product, paste a listing or upload a photo next to the product field. Check the name and online price if available.
2. Enter an area or pincode, use your location or pick a spot on the map. Choose 2, 5 or 10 km and a call language. Browser practice only needs a product.
3. Type or **Dictate** what matters. You have 600 characters. For example, “Any UK size from 8 to 12 works” or “Ask about both automatic and semi-automatic machines.” Stop dictation and edit the text before searching. Sarvam Dictate sends up to 25 seconds of audio to Sarvam. Choose the call language first. The default for dictation is Hindi. Type if voice input fails.
4. An Amazon or Flipkart product link with a fetched price defaults to the listed price. Choose **Custom** to enter your own maximum. If the price cannot be fetched, enter a custom amount. Set **Target price** lower than the maximum if you enter both. Once a matching quote is at or below that price and within budget, the caller confirms it and stops negotiating. You decide whether to buy.
5. Choose **Find my shop**. Search progress appears alongside the map on wide screens and above it on phones. The list and map show only shops with phone numbers. Select a numbered pin to see the shop name and distance when available. For slippers and flip-flops, footwear sellers appear first by distance. Between 10 am and 8 pm IST, **Call** and **Call selected** phone real shops, up to three at a time, after you confirm. Outside those hours the same buttons start browser practice, with any number of listed shops in the order you tick them. **Play the shopkeeper yourself instead** starts it at any time. Choose **Test as shopkeeper** once. Each conversation starts after the previous one finishes. Use **Hang up** to advance or **Stop all** to cancel. No shop receives a phone call in this mode.
6. When the last call ends, a **Price comparison** table puts every shop side by side: first price, final price, how far it came down, bill and warranty, and the full conversation one click away.
7. Choose **Share on WhatsApp** for a matching quote. Review the comparison, translate it or create and download a Sarvam Bulbul voiceover. On supported devices, **Share audio** opens the system share sheet for WhatsApp. For a catalogue voiceover, enter a verified script in the catalogue field in the selected language. WhatsApp opens with the text for you to review. Expand a completed shop and choose **Translate this** to read the offer in your chosen Indian language. Review the transcript, final price, bill and warranty details. Quotes outside the limits or with unconfirmed specifications stay out of the best-price comparison. The buyer decides whether to order. The app does not pay or book purchases.

A shop returning a recent call can continue the conversation. Other incoming callers hear a short message.

When a shop quotes several variants together, the caller pauses bidding to keep each price with the right item. A disputed amount is excluded from the result unless the shop confirms it again. Check the transcript for the alternatives.

### Practise comparing offers

Each shop has a separate transcript in the conversation panel. The next shop can hear the best confirmed matching price from this practice round. A buyer’s unaccepted bid never counts. If voice is offline, type an in-stock quote for the requested item and choose **Send price**. Select **Say yes** to agree to the counteroffer. Text practice runs in the current tab and disappears on reload.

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

### Deployment

The full API is [above](#4-plain-api-from-any-code). See also [agent setup](https://save-some-cash.13-207-128-220.sslip.io/agents) and the [OpenAPI description](https://save-some-cash.13-207-128-220.sslip.io/openapi.json).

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
