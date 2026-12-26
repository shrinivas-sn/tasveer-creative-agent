import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentArtifact, AgentMessage, AgentResponse } from "@fal-ai/client";
import { mediaLinks, toAgentRequest, toPrompt } from "../lib/request";
import { toTurn } from "../lib/turn";
import type { ChatRequest } from "../lib/types";

const base: AgentResponse = {
  id: "r1",
  status: "in_progress",
  output: [],
  error: null,
  usage: null,
  fal: { conversation_id: "c1", phase: "running", sequence_number: 1, pending_input_ids: [], final_artifact_ids: [] },
};
const image = (id: string): AgentArtifact => ({
  id,
  type: "fal.artifact",
  kind: "media",
  media_type: "image",
  revision: 1,
  files: [{ role: "output", url: `https://x/${id}.png`, mime_type: "image/png" }],
});
const ask: ChatRequest = { text: "a cat", attachments: [], shape: "auto", checkFirst: false, requestKey: "k" };

test("a failed run keeps the results it did make", () => {
  const turn = toTurn({ ...base, status: "failed", output: [image("a")], error: { code: "x", message: "One failed" } });
  assert.equal(turn.state, "failed");
  assert.equal(turn.error, "One failed");
  assert.equal(turn.media.length, 1);
});

test("final results win over drafts", () => {
  const fal = { ...base.fal, final_artifact_ids: ["b"] };
  const turn = toTurn({ ...base, status: "completed", output: [image("a"), image("b")], fal });
  assert.deepEqual(turn.media.map((m) => m.id), ["b"]);
});

test("a video artifact shows the video, not its poster", () => {
  const files = [
    { role: "poster", url: "https://x/p.jpg", mime_type: "image/jpeg" },
    { role: "output", url: "https://x/v.mp4", mime_type: "video/mp4" },
  ];
  const [media] = toTurn({ ...base, output: [{ ...image("v"), media_type: "video", files }] }).media;
  assert.deepEqual(media, { id: "v", kind: "video", url: "https://x/v.mp4" });
});

test("separate messages stay separate paragraphs", () => {
  const say = (id: string, text: string): AgentMessage => ({
    id,
    type: "message",
    role: "assistant",
    status: "completed",
    content: [{ type: "output_text", text, annotations: [] }],
  });
  assert.equal(toTurn({ ...base, output: [say("1", "One."), say("2", "Two.")] }).text, "One.\n\nTwo.");
});

test("the request carries the shape, the approval choice and pasted media links", () => {
  const request = toAgentRequest({ ...ask, text: "Edit https://x.com/a.png?w=1, please", shape: "9:16", checkFirst: true });
  assert.deepEqual(request.fal?.generation_settings_overrides, {
    reviewBeforeGenerating: true,
    preferences: { aspect_ratio: "9:16" },
  });
  assert.deepEqual((request.input as { content: unknown[] }[])[0].content[1], { type: "input_image", image_url: "https://x.com/a.png?w=1" });
  assert.equal(mediaLinks("see https://x.com/page").length, 0);
});

test("bad input is refused with a clear reason", () => {
  assert.throws(() => toAgentRequest({ ...ask, text: "  " }), /what you want/);
  const attachments = [{ kind: "image" as const, url: "http://x/a.png", name: "a" }];
  assert.throws(() => toAgentRequest({ ...ask, attachments }), /https/);
});

test("a stored request turns back into what the user typed", () => {
  const attachments = [{ kind: "video" as const, url: "https://x/v.mp4", name: "Video", mime: "video/mp4" }];
  assert.deepEqual(toPrompt(toAgentRequest({ ...ask, attachments }).input), { text: "a cat", attachments });
});
