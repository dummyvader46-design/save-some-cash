# Save Some Cash

**It phones the shops near you and bargains in their language, so a good price isn't only for people who like to haggle.**

### [Try it live](https://save-some-cash.13-207-128-220.sslip.io/) · [Watch the film](https://save-some-cash.13-207-128-220.sslip.io/demo) · [Give it to your AI agent](https://save-some-cash.13-207-128-220.sslip.io/agents) · [Run it yourself](#run-it-yourself)

[![A shop's shutter rolls up on a dark street. The light spreads from shop to shop until the open ones form a rupee sign](docs/street.webp)](https://save-some-cash.13-207-128-220.sslip.io/demo)

*From our two-minute film, in Hinglish, Tamil or Kannada. Press the picture to watch it with sound.*

---

Say you want an iPhone 16. Online it is ₹69,900, and you know that within ten seconds. The shop two streets away might let it go for ₹65,000, but that price isn't written down anywhere. It sits in the shopkeeper's head, and it depends on who asks.

To hear it, you would have to find five numbers, make five calls and haggle five times, perhaps in a language you only half speak. It's easier to press Buy now and get on with your day.

So you may pay more than you needed to. And the shopkeeper, who had the phone on the shelf and room to come down, never learns that someone nearby wanted it.

We built this for both of you.

**In this README:** [What happens when you ask](#what-happens-when-you-ask) · [Try it in two minutes](#try-it-in-two-minutes) · [Let your own AI do the asking](#let-your-own-ai-do-the-asking) · [Inside the call](#inside-the-call) · [Fair to the shopkeeper](#fair-to-the-shopkeeper) · [Run it yourself](#run-it-yourself) · [Where everything is](#where-everything-is)

## What happens when you ask

You tell it what you want the way you would tell a friend: "an iPhone 16, somewhere near Koramangala". Have a live chat about it, say it in any of 11 languages, type it, paste an Amazon or Flipkart link, or send a photo. If all you know is that you need "something to cook rice", it will suggest what to look for.

It finds nearby shops with a phone number and puts the ones most likely to have it at the top. You choose up to three. Nobody is called until you say so.

![The shopping helper has found three shops and shows a button, Call these 3 shops](docs/helper.jpg)

Then it starts calling, and you can read along. It asks whether the shop has the exact model, what it costs, and whether there is a bill and a warranty. Then it asks for a little less.

![A call in Hindi, line by line, beside the list of shops being called](docs/call.jpg)

Suppose Sharma Electronics starts at ₹68,500 and comes down to ₹67,000. That's the price it asks the next shop to beat. Once every shop has answered, it calls the one with the second-lowest price back and asks if they can beat the lowest. If a shopkeeper slips from Hindi into Kannada, so does the caller. If you set a target price, it stops as soon as a shop agrees to it.

At the end, the prices sit side by side.

| Shop | First price | After bargaining | Against ₹69,900 online |
| --- | --- | --- | --- |
| **City Home** | ₹68,000 | **₹65,000** | **₹4,900 less** |
| Gupta Stores | ₹68,900 | ₹66,000 | ₹3,900 less |
| Sharma Electronics | ₹68,500 | ₹67,000 | ₹2,900 less |

*The shops and prices on this page and in the film are examples. When online turns out cheaper, it tells you that too.*

Every word of every call is one click away, so you can check what was promised. You can have the offer translated, or send it home on WhatsApp as a message or a voice note. If you already have a bill or a quote, it will read out the price, GST and warranty for you. Before you set out, it can write you a short checklist for that shop in your language: the price you agreed, the bill to ask for, the seal to look at. Whether to buy is still up to you. It never orders and never pays.

## Try it in two minutes

There is nothing to install and no login.

**Be the shopkeeper.** This rings nobody, and it's the best way to hear it bargain.

1. Open the [live site](https://save-some-cash.13-207-128-220.sslip.io/). Enter a product and an area, and press **Find my shop**.
2. Press **Play the shopkeeper yourself instead**, then **Test as shopkeeper**, and allow the microphone.
3. Name your price and hold your ground. Answer in another language and it will follow you. Cut in and it will stop talking.
4. Hang up, and see the price it got out of you.

No microphone? Type your price instead.

**Or let it ring the shops.** Press **Just tell us what you want**, say *"I need a mixer grinder in Jayanagar"*, pick your shops and press the call button. These are real shopkeepers, called between 10 am and 8 pm IST, so please choose something you'd really like to buy. When calling is closed, the same buttons start a practice call.

## Let your own AI do the asking

The assistant you already talk to can use all of this. Give it one web address, and it can phone shops for you.

```text
https://save-some-cash.13-207-128-220.sslip.io/mcp
```

It speaks MCP, the common way to give an AI assistant new tools. There is no key and no sign-up. In Claude Code, it takes one line:

```sh
claude mcp add --transport http save-some-cash https://save-some-cash.13-207-128-220.sslip.io/mcp
```

Then ask for things the way you normally would:

> I'm about to order this mixer. Check if any shop near 560041 will beat it, and show me the shops before you call.

> Amma needs a pressure cooker in Madurai. Call in Tamil, and find one she can collect today.

> Here's my list for the new flat: a fridge, a washing machine and a gas stove. Find the best local price for each.

<details>
<summary><b>Claude on the web, Cursor, Muse and other assistants</b></summary>

**Claude (web or desktop app).** Open the settings, find **Connectors**, add a custom connector and paste the address. Leave the login fields empty.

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

**Muse and other chat assistants.** Paste this into the chat:

```text
Build me a custom connector for this MCP server: https://save-some-cash.13-207-128-220.sslip.io/mcp
It uses HTTP. Finding shops needs no login.
```

Menus differ between apps and change over time. If yours takes a "remote" or "HTTP" MCP server, this address is all it needs.

**A standing instruction worth giving your agent:**

```text
When I want to buy something in India, use save-some-cash before I pay online.
Find the shops first and show me the list. Ring them only after I say yes.
Then tell me the best price, how much less it is than online, and whether they
give a bill and warranty. Never tell me a price that isn't in the results.
```

</details>

<details>
<summary><b>The tools it gets</b></summary>

| Tool | What it does | Rings anyone? |
| --- | --- | --- |
| `find_shops` | Takes a product or link and an area. Returns nearby shops. | No |
| `call_shops` | Phones up to three shops you pick, and bargains. | **Yes, real shops** |
| `get_search` | How the calls are going, every price, and the best one. Can wait for up to 25 seconds. | No |
| `get_conversation` | Every word of one call. | No |
| `before_you_pay` | What to check at the counter, for a shop that gave a price. | No |
| `list_calls` | Past calls, for our team only. Needs a code. | No |

The tools tell your agent that `call_shops` disturbs real people, and that it should show you the shops and get your yes first. Keep your assistant's own "ask before using a tool" setting on for that one.

</details>

<details>
<summary><b>The same thing from your own code</b></summary>

Every tool is also a web address that takes and returns JSON: `POST /api/v1/<tool>`. The full description is in [openapi.json](https://save-some-cash.13-207-128-220.sslip.io/openapi.json).

**Find shops.** This rings nobody.

```sh
curl https://save-some-cash.13-207-128-220.sslip.io/api/v1/find_shops \
  -H 'content-type: application/json' \
  -d '{"product": "iPhone 16 128 GB", "area": "Koramangala, Bengaluru", "online_price": 69900}'
```

You get a `search_id` and a list of shops, each with a `shop_id`, name, distance, rating and phone number. Optional: `radius_km` (1 to 15) and `language`.

**Call the ones you like.** This rings real shops, so ask the person first. It answers at once, while the calls carry on.

```sh
curl https://save-some-cash.13-207-128-220.sslip.io/api/v1/call_shops \
  -H 'content-type: application/json' \
  -d '{"search_id": "SEARCH_ID", "shop_ids": ["SHOP_1", "SHOP_2"]}'
```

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

</details>

## Inside the call

A shopkeeper might mix Hindi with English, stop mid-sentence to serve someone and say the price only once. The caller has to catch every word and know when to speak. Every AI step of that runs on Sarvam.

```mermaid
flowchart LR
  A[Shopkeeper speaks] --> B[Saaras v4<br/>hears the words]
  B --> C[Sarvam Prism<br/>finished, or only a pause?]
  B --> D[Sarvam 105B Conversations<br/>writes the reply]
  C -->|go| E
  D --> E[Bulbul<br/>speaks it]
  E --> A
  B --> F[Sarvam 105B<br/>reads the finished call]
  F --> G[Price, stock, bill, warranty]
```

Saaras v4 picks up the words as they're spoken. When the shopkeeper goes quiet, Prism works out whether they've finished or asked us to hold. While Prism decides, 105B Conversations is already writing the reply, and Bulbul begins speaking before the last sentence is written. If the shopkeeper cuts in, it stops, and whatever was left unsaid is thrown away.

Because the steps overlap, the pauses are short. In 23 browser practice calls on 26 December, half of the 175 replies started within 0.4 seconds, and three quarters within 0.55. We count from the moment speech recognition marks the end of speech to the first sound we send, so your own connection adds to that.

When the call ends, Sarvam 105B reads the conversation and notes the price, stock, bill and warranty. A price counts only if the shopkeeper said it.

Two things are never left to a model. Code decides each offer. And if a reply quotes a price no other shop gave, that sentence is cut before the caller can say it.

<details>
<summary><b>One reply, step by step, with the code</b></summary>

1. **Saaras v4 listens** over a realtime socket, 100 ms of sound at a time. It is told which language the call is in, and told again the moment that changes. Prism works out from the shopkeeper's words which language they are speaking, so the caller switches when they do, or when they ask for it ("Hindi mein bolo"). ([stt.js](server/voice/stt.js))
2. **Prism and 105B Conversations start together.** The reply is drafted while Prism is still deciding whether the shopkeeper has finished, so no time is lost waiting. ([call.js](server/voice/call.js))
3. **Prism answers several questions in one request:** have they finished, did they ask us to hold and, early in the call, is this a person, a recording or another AI? It gets 350 ms. A confident "finished" means a 150 ms pause before replying, and an unsure one means up to 1.3 seconds. ([turns.js](server/voice/turns.js), [who.js](server/voice/who.js))
4. **Bulbul speaks sentence by sentence,** as phone-quality sound, while the rest of the reply is still being written. ([tts.js](server/voice/tts.js))
5. **Sarvam 105B reads the finished call** into fixed fields: stock, first price, final price, bill and warranty. ([hunt.js](server/hunt.js), [bargain.js](server/bargain.js))

</details>

### Every Sarvam product, and its job

| Product | Its job here | Code |
| --- | --- | --- |
| **On the call** | | |
| Saaras v4 | Hears the shopkeeper as they speak. | [stt.js](server/voice/stt.js) |
| Sarvam Prism | Judges pauses, holds, recordings and bots. Before the call, it ranks shops by how likely they are to sell the product. | [turns.js](server/voice/turns.js), [who.js](server/voice/who.js), [hunt.js](server/hunt.js) |
| Sarvam 105B Conversations | Writes each reply, streamed word by word. | [sarvam.js](server/sarvam.js) |
| Bulbul v4 Flash | Speaks in all 11 languages in one voice, so it stays the same person when the language changes. | [tts.js](server/voice/tts.js) |
| Sarvam 105B | Turns the finished conversation into price, stock, bill and warranty. | [hunt.js](server/hunt.js) |
| **On the buyer's side** | | |
| Managed Agents (Sarvam 105B) | Runs the shopping helper you can type or talk to. It can offer to call shops, never start a call. | [chat.js](server/chat.js) |
| Voice Agents | Has a live chat with you to learn what you want and where, then passes your words to the helper. | [voicedesk.js](server/voicedesk.js), [desk.js](web/desk.js) |
| Saaras v4, for clips | Hears what you say to the helper, and in which language. | [chat.js](server/chat.js) |
| Language identification | Sees that "mujhe mixer chahiye" is Hindi in English letters, so the helper answers the same way. | [chat.js](server/chat.js) |
| EmbeddingGemma 2 | Knows what to suggest for "something to cook rice". | [ideas.js](server/ideas.js) |
| Token Factory (Qwen 3.8 27B) | Names a product from a photo or screenshot. | [index.js](server/index.js) |
| Sarvam Dictate | Takes down your notes, so you needn't type them. | [index.js](server/index.js) |
| Document AI | Reads the price, GST and warranty from a bill or quote. | [document.js](server/document.js) |
| Mayura | Translates a shop's offer into your language. | [index.js](server/index.js) |
| Bulbul v3 | Reads the offer aloud, for a voice note on WhatsApp. | [index.js](server/index.js) |
| Cowork | Home of "Before you pay", the agent that writes your checklist for the counter. | [checklist.js](server/checklist.js) |
| **Telling the story** | | |
| Content Studio (Dubbing) | Dubbed our film into Tamil and Kannada. | [dub-film.js](scripts/dub-film.js) |

## Fair to the shopkeeper

AI is learning to shop for us in the big online stores, where everything has a page and a button. A shop with only a phone number is easy to miss. We didn't want to ask shopkeepers to build a website or install another app. They already answer the phone, so we taught the AI to call.

A shopkeeper who picks up is giving us their time, and the caller is built to respect that:

- It says it is an AI when asked.
- It mentions a rival price only if another shop really gave it.
- It calls between 10 am and 8 pm, and rings a shop at most twice in 24 hours.
- If a shop asks not to be called, it isn't called again.
- Calls with shops are never recorded. The written conversation is deleted after seven days.

To keep that promise, the live site makes at most 20 calls a day in all, and up to six shops for each visitor. The [full limits](docs/guide.md#limits-and-good-calling) are in the guide.

## Run it yourself

You need Git, [Node.js](https://nodejs.org/) 22 or newer, npm and Google Chrome. There is no build step.

```sh
git clone https://github.com/dummyvader46-design/save-some-cash.git
cd save-some-cash
npm ci
cp .env.example .env
git config core.hooksPath .githooks
npm start
```

Open `http://localhost:8787`. The form loads without any keys. To hear it bargain, put your `SARVAM_API_KEY` in `.env`, start the server again and allow the microphone. If the shop search can't find Chrome, set `CHROME_PATH`. Press Ctrl+C to stop.

```sh
npm test
```

The tests use stand-ins for the voice and the phone, so they never ring anyone. Run `npm run check:secrets` before you push.

To connect a phone line or put it on your own server, follow [phone setup](docs/guide.md#phone-setup) and [deployment](docs/guide.md#deployment).

## Where everything is

| | |
| --- | --- |
| **See it** | [Live site](https://save-some-cash.13-207-128-220.sslip.io/) · [Two-minute film](https://save-some-cash.13-207-128-220.sslip.io/demo) |
| **Connect it** | [Agent setup](https://save-some-cash.13-207-128-220.sslip.io/agents) · MCP address: `https://save-some-cash.13-207-128-220.sslip.io/mcp` · [OpenAPI description](https://save-some-cash.13-207-128-220.sslip.io/openapi.json) |
| **Read more** | [The full guide](docs/guide.md): the form step by step, how it negotiates, phone setup, deployment and limits |
| **How it bargains** | [bargain.js](server/bargain.js), what the caller is told and how each offer is decided · [languages.js](server/languages.js), the first words it says · [everyday.js](server/everyday.js), how it keeps its Hindi everyday |
| **How it talks** | [call.js](server/voice/call.js), one call from hello to goodbye · [turns.js](server/voice/turns.js), when to speak and when to wait |
| **How it finds shops** | [stores.js](server/stores.js) and [places.js](server/places.js) · [hunt.js](server/hunt.js), one search and all its calls |
| **What agents use** | [agents.js](server/agents.js) |
| **Proof it holds** | [tests](tests) |

---

Two of us built this in five days, for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) in December 2026.

When a call goes well, the buyer keeps a little money and the shop makes a sale it would never have known about. We have a line for that.

**Paisa bache, gali chale.** The money is saved, and the street stays alive.

[MIT licence](LICENSE)
