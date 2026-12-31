# Tasveer: a creative agent for photos and videos

Say what you want, or tap a starter and add one photo. An agent built on the fal Agent SDK plans the work, asks when something is unclear, and puts the picture or video in the chat.

**Status: this app has only run in demo mode and in tests against a stand-in for fal. It has not been tested against live fal**, so anything below about real runs is how it is designed to work, not something observed.

## Version 1: what is built

1. **One-tap starters** for products, people, pets, photo to video, and a festival poster. A first-time user gets a result without writing a prompt.
2. **A chat that shows the work:** replies as they arrive, a live progress card, and a Stop button.
3. **Add your own photo, video or link:** pick, drop or paste.
4. **Change a result or turn it into a video** from its card, in the same chat.
5. **Questions and approvals as buttons and boxes** in the thread, plus an "Ask me before making anything" switch.
6. **Past chats:** list, reopen with their results, delete.
7. **Clear failures:** partial results stay, dropped connections resume the same run, and errors say what to do next.
8. **Shape choice and a cost line** for each chat.

## Version 2: what comes next, in order

1. **Login:** people get their chats on every device, and each person gets a spending limit.
2. **Brand kit:** a shop saves its logo, colours and style once, and every result matches.
3. **Save a chat as a starter:** a result that worked can be repeated on the next product in one tap.
4. **Many photos at once:** sellers have 50 products, not one.
5. **Before and after slider:** the user can check that the product or face hasn't changed.
6. **Model picker:** useful to experts, but it asks a beginner a question they can't answer.
7. **Audio and 3D:** fewer of these users need them.

## Run it

You need Node.js 22.22 or newer.

```bash
npm install
npm run demo        # no key needed: sample pictures, no AI
```

Open http://localhost:3000. For real results (these steps have not been tried yet):

1. Create a key on fal with the **AGENT** permission preset, and add a little credit.
2. Copy `.env.example` to `.env.local` and fill it in.
3. Run `npm run check`. It makes one small picture with your key and says what works.
4. Run `npm run dev`.

| Variable | Needed? | What it does |
| --- | --- | --- |
| `FAL_KEY` | Yes | fal API key with the AGENT preset. Stays on the server. |
| `ACCESS_CODE` | On a public link | Visitors type this code first, because each run spends your credit. |
| `DEMO` | No | `1` runs without a key and shows sample pictures. |

It has not been deployed. The plan is to import the repo in Vercel and set the same variables there.

## How it works

```
Browser ── POST /api/chat ──> Next.js server ── fal Agent SDK ──> fal
   ^                               |
   └── one JSON line per update ───┘

Browser ── file ──> fal storage (one-time address from /api/upload)
```

| Where | What |
| --- | --- |
| `lib/turn.ts` | Turns a fal snapshot into the small `Turn` the UI draws. The only place that knows fal's response format. |
| `lib/request.ts` | Checks the user's request and builds the SDK request. |
| `lib/server.ts` | The SDK client, the access code, error messages and streaming. |
| `lib/api.ts` | The browser side: `follow()` watches a run and reconnects to it. |
| `lib/demo-fal.ts` | Stands in for fal's servers in demo mode and in tests. |
| `components/` | The screens. `App.tsx` holds the state. |

### Choices worth knowing

- **SDK version is pinned to `1.11.0-alpha.4`.** The Agent methods are in that release and not in the newer `alpha.5`, `alpha.6` or `1.11.0`, so an upgrade would break the app.
- **Built to avoid a second charge on a retry.** Each request carries a key meant to let fal recognise a repeat. After the first reply, the app follows the run by its id. Not yet tested on live fal.
- **No database.** What was said is read back from fal. The list of chats stays in the browser, because all visitors share one fal account and must not see each other's chats.
- **Uploads skip our server.** Many hosts cap a request at a few MB, which is too small for video.

### Known limits

- Clearing the browser's data loses the list of chats.
- Anyone with the access code spends from the same fal account. Set a spending limit there too.

## Tests

```bash
npm test
npm run typecheck
```

The tests run the real components, routes and SDK against the demo stand-in. They cover the main flow, starters, questions, approvals, stop, failure, a dropped connection, reopening and the access code. They don't call fal. `npm run check` is written to call it, but has not been run with a real key.

AI coding tools were used to build this, as the brief allows.
