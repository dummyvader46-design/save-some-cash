# The full guide

The [README](../README.md) tells the story and gets you started. This page has the details: what each part of the form does, how the caller negotiates, how to connect a phone line, and every limit.

**On this page:** [What the caller does](#what-the-caller-does) · [The form, step by step](#the-form-step-by-step) · [Practise comparing offers](#practise-comparing-offers) · [How the buyer negotiates](#how-the-buyer-negotiates) · [Languages](#languages) · [How it fits together](#how-it-fits-together) · [Phone setup](#phone-setup) · [Learn from past calls](#learn-from-past-calls) · [Deployment](#deployment) · [Limits and good calling](#limits-and-good-calling)

## What the caller does

The caller can ask about optional accessories, pickup discounts and the requested quantity when relevant, and about installation only for things a shop fits, such as an AC or a washing machine. It does not assume extra charges.

For a first quote at least 95% of the fetched listing price, the Hindi caller can mention the listing and ask for a better price. Open a completed shop to review the discussion summary and transcript. A confirmed matching quote at or below your target ends the comparison before the next shop. You decide whether to buy.

When a shop lowers its quote for one item, the next shop can hear that revised price. A size question from the buyer alone does not create separate offers.

## The form, step by step

1. Enter a product, paste a listing or upload a photo next to the product field. Check the name and online price if available.
2. Enter an area or pincode, use your location or pick a spot on the map. Choose 2, 5 or 10 km and a call language. Browser practice only needs a product.
3. Type or **Dictate** what matters. You have 600 characters. For example, “Any UK size from 8 to 12 works” or “Ask about both automatic and semi-automatic machines.” Stop dictation and edit the text before searching. Sarvam Dictate sends up to 25 seconds of audio to Sarvam. Choose the call language first. The default for dictation is Hindi. Type if voice input fails.
4. An Amazon or Flipkart product link with a fetched price defaults to the listed price. Choose **Custom** to enter your own maximum. If the price cannot be fetched, enter a custom amount. Set **Target price** lower than the maximum if you enter both. Once a matching quote is at or below that price and within budget, the caller confirms it and stops negotiating. You decide whether to buy.
5. Choose **Find my shop**. Search progress appears alongside the map on wide screens and above it on phones. The list and map show only shops with phone numbers. Select a numbered pin to see the shop name and distance when available. For slippers and flip-flops, footwear sellers appear first by distance. Between 10 am and 8 pm IST, **Call** and **Call selected** phone real shops, up to three at a time, after you confirm. Outside those hours the same buttons start browser practice, with any number of listed shops in the order you tick them. **Play the shopkeeper yourself instead** starts it at any time. Choose **Test as shopkeeper** once. Each conversation starts after the previous one finishes. Use **Hang up** to advance or **Stop all** to cancel. No shop receives a phone call in this mode.
6. When the last call ends, a **Price comparison** table puts every shop side by side: first price, final price, how far it came down, bill and warranty, and the full conversation one click away.
7. Choose **Share on WhatsApp** for a matching quote. Review the comparison, translate it or create and download a Sarvam Bulbul voiceover. On supported devices, **Share audio** opens the system share sheet for WhatsApp. For a catalogue voiceover, enter a verified script in the catalogue field in the selected language. WhatsApp opens with the text for you to review. Expand a completed shop and choose **Translate this** to read the offer in your chosen Indian language. Review the transcript, final price, bill and warranty details. Quotes outside the limits or with unconfirmed specifications stay out of the best-price comparison. The buyer decides whether to order. The app does not pay or book purchases.

A shop returning a recent call can continue the conversation. Other incoming callers hear a short message.

When a shop quotes several variants together, the caller pauses bidding to keep each price with the right item. A disputed amount is excluded from the result unless the shop confirms it again. Check the transcript for the alternatives.

## Practise comparing offers

Each shop has a separate transcript in the conversation panel. The next shop can hear the best confirmed matching price from this practice round. A buyer’s unaccepted bid never counts. If voice is offline, type an in-stock quote for the requested item and choose **Send price**. Select **Say yes** to agree to the counteroffer. Text practice runs in the current tab and disappears on reload.

For example, with no tighter limit, if one seller quotes ₹294 and the next asks ₹300, the caller can ask for ₹290. A ₹280 stop threshold keeps the bid under ₹280. A cheaper quote never justifies raising the offer. A price comparison does not place an order.

## How the buyer negotiates

The caller uses short, varied acknowledgements only when relevant and asks whether delivery is available before asking its charge. The caller asks for a clear quote before bidding. It keeps sizes separate, respects a fixed price and uses an earlier matching offer only once. For background, see [Harvard’s advice on reciprocal concessions](https://www.pon.harvard.edu/daily/four-strategies-for-making-concessions/), the [Stanford CraigslistBargain example](https://github.com/stanfordnlp/cocoa/blob/master/craigslistbargain/README.md) and [the paper on separating strategy from dialogue](https://aclanthology.org/D18-1256/).

When a store or category link has no identifiable item, type the product name or paste a direct product page. Changing the product clears the previous shop list, item notes and price limits. The practice dialog shows the new name before the microphone starts.

## Languages

The call menu supports 11 languages: Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. Calls can use the local language, Hindi, English and a language selected by the buyer. The caller can switch within the available set. Dictation uses the chosen language or the browser language when Local language is selected.

## How it fits together

The browser submits a search to the Node server. The server looks up shops and holds each conversation through Sarvam, as shown in [Inside the call](../README.md#inside-the-call). It stores the transcript and extracted quote for review. The server keeps API keys in its environment. For the optional Google Places search provider, see `STORE_SOURCE` and `GOOGLE_PLACES_KEY` in `.env.example`.

## Phone setup

Set `PUBLIC_HOST` to the public HTTPS host and configure `STREAM_KEY`, `OPERATOR_CODE` and `PHONE_LINE`. For Vobiz set `VOBIZ_AUTH_ID`, `VOBIZ_AUTH_TOKEN` and `VOBIZ_NUMBER`. For VoiceLink set `VOICELINK_API_TOKEN` and `VOICELINK_NUMBER`. Set `TEST_PHONE` to your own number before testing. It redirects outgoing shop calls to you.

On Vobiz, `node scripts/vobiz.js` shows the incoming call route. The `attach` and `restore` arguments change and restore it. Collaborators signed in with the GitHub CLI and configured in `TESTERS` can use `npm run test-call -- "men's slippers" "Koramangala, Bengaluru"` to ring their own registered phone.

## Learn from past calls

A team member with a code can ask their AI assistant to review earlier calls. Connect it once, and keep the code out of the chat:

```sh
claude mcp add --transport http save-some-cash https://save-some-cash.13-207-128-220.sslip.io/mcp --header "Authorization: Bearer YOUR_CODE"
```

Then say: "Read my last 5 test calls and tell me what to improve." It uses `list_calls` and `get_conversation`, which include reply times and a link to each test's recording. The same list, with a player, is at `/calls`. To be recorded in the browser, open the site with `#team` at the end of the address and enter the code first. A code goes in the server's `TESTERS` as `github-name:code:mobile`.

## Deployment

The API is described in the [README](../README.md#let-your-own-ai-do-the-asking). See also [agent setup](https://save-some-cash.13-207-128-220.sslip.io/agents) and the [OpenAPI description](https://save-some-cash.13-207-128-220.sslip.io/openapi.json).

[Server setup](../deploy/setup.sh) installs the app on Ubuntu. The [updater](../deploy/update.sh) checks main every minute. It tests a candidate before switching versions and waits while a call or search is active.

## Limits and good calling

- Default outgoing shop hours are 10 am to 8 pm IST. A shop gets at most two outbound calls in a rolling 24-hour period. A verified request to stop calling blocks that number.
- The default allowance is 20 calls per 24 hours across the site, API and MCP, including callbacks. A visitor can have up to six shops called a day. Up to three shops can be queued or ringing. The default number of simultaneous phone calls is one on Vobiz and two on VoiceLink.
- Browser practice defaults to eight sessions per visitor and 40 total per day. The default search allowance is 200 per day across visitors. Calls have a four-minute limit. Registered testers have separate access for their own phones.
- The shopping helper takes up to 100 new chats a day across the site (`DAILY_CHATS`), and 30 messages a chat. It works under the same search and call limits as the website. Voice clips are sent to Sarvam to be understood and are not saved here.
- The live chat runs up to 30 minutes a day across the site (`DAILY_VOICE_MINUTES`) and 3 minutes at a time. It needs its own Voice Agents key; without one the button is hidden. It never calls a shop.
- The checklist for the counter is written up to 100 times a day across the site (`DAILY_CHECKLISTS`). It is based on the price, stock, bill and warranty noted from the call. The agent that writes it was made in Cowork; set `PAY_AGENT` to use your own.
- The caller identifies itself as an AI assistant when asked. It must use actual competing quotes and ask again if a price is unclear. Check the transcript before relying on a quote.
- Calls with shops and visitors' browser conversations are never recorded. Only tests the team starts, in the browser with a code or on their own phones, are recorded, in [recording.js](../server/recording.js). Search details and transcripts are stored on the server, and the team reads them to improve the caller. An hourly cleanup removes all of it after seven days. Avoid entering payment details or personal contact information in the notes.

### Current status

Browser comparisons run one shop at a time. Voice practice uses the microphone and one practice session per shop. Text practice uses typed prices and a rule-based buyer.

Browser practice is available on the live site. Anyone can have shops called from it, within the limits above. Check the quoted model, total and availability with the seller before buying.

Practice results show the price captured from each seller, including quotes that still need a specification or budget check. The agent asks about additional charges when relevant to the item or raised in the conversation.
