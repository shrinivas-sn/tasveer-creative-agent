// `npm run check`: one real run with your own key, before you share the app.
// It makes one small picture, so it spends a little fal credit.
import { agent, explain } from "../lib/server";
import { toAgentRequest } from "../lib/request";
import { toTurn } from "../lib/turn";
import { POST as startUpload } from "../app/api/upload/route";

if (!process.env.FAL_KEY) throw new Error("Put FAL_KEY in .env.local first.");

const request = toAgentRequest({
  text: "Make one simple picture of a red ceramic cup on a white table. One image only, lowest cost model.",
  attachments: [],
  shape: "1:1",
  checkFirst: false,
  requestKey: "",
});

try {
  let line = "";
  let turn;
  for await (const snapshot of agent().stream(request, { timeoutMs: 180_000 })) {
    turn = toTurn(snapshot);
    const now = `${turn.state}: ${turn.steps.map((s) => `${s.label} (${s.state})`).join(", ") || turn.activity}`;
    if (now !== line) console.log((line = now));
  }
  console.log("Run:", turn?.media.length ? `OK ${turn.media[0].url}` : `no picture. ${turn?.error ?? turn?.text}`);
  if (turn?.asks.length) console.log("It asked first:", JSON.stringify(turn.asks));
} catch (error) {
  console.log("Run failed:", explain(error).message);
}

const headers = { "x-access-code": process.env.ACCESS_CODE ?? "" };
const body = JSON.stringify({ name: "test.png", type: "image/png", size: 1000 });
const upload = await startUpload(new Request("http://localhost/api/upload", { method: "POST", headers, body }));
console.log("Uploads:", upload.ok ? "OK" : `failed (${upload.status}). See the line above for fal's reason.`);
