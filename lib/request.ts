import type { AgentInputContent, AgentRequest } from "@fal-ai/client";
import type { Attachment, ChatRequest, Prompt } from "./types";

const MAX_TEXT = 4000;
const MAX_ATTACHMENTS = 6;

/** Checks what the browser sent and builds the request for the fal Agent SDK. */
export function toAgentRequest(body: ChatRequest): AgentRequest {
  const text = String(body.text ?? "").trim();
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  if (!text) throw new Error("Tell the agent what you want to make.");
  if (text.length > MAX_TEXT) throw new Error(`Keep the request under ${MAX_TEXT} characters.`);
  if (attachments.length > MAX_ATTACHMENTS) throw new Error(`Attach up to ${MAX_ATTACHMENTS} files.`);

  const linked = mediaLinks(text).filter((link) => !attachments.some((a) => a.url === link.url));

  return {
    input: [
      {
        role: "user",
        content: [{ type: "input_text", text }, ...[...attachments, ...linked].map(toContent)],
      },
    ],
    ...(body.conversationId ? { conversation: body.conversationId } : {}),
    fal: {
      on_ambiguity: "ask", // ask a question instead of guessing on something expensive
      generation_settings_overrides: {
        reviewBeforeGenerating: body.checkFirst === true,
        ...(body.shape && body.shape !== "auto" ? { preferences: { aspect_ratio: body.shape } } : {}),
      },
    },
  };
}

function toContent(attachment: Attachment): AgentInputContent {
  if (attachment.kind === "artifact" && attachment.artifactId) {
    return { type: "fal.input_artifact", artifact_id: attachment.artifactId };
  }
  if (!attachment.url.startsWith("https://") && !attachment.url.startsWith("/api/demo-files/")) {
    throw new Error("Attachments need a public https link.");
  }
  if (attachment.kind === "video") {
    return { type: "input_file", file_url: attachment.url, mime_type: attachment.mime ?? "video/mp4" };
  }
  return { type: "input_image", image_url: attachment.url };
}

/** A pasted link that points straight at a picture or a video becomes an attachment. */
export function mediaLinks(text: string): Attachment[] {
  const links = text.match(/https:\/\/[^\s<>"]+/g) ?? [];
  return links.flatMap((raw): Attachment[] => {
    const url = raw.replace(/[),.;!?]+$/, "");
    const path = url.split(/[?#]/)[0].toLowerCase();
    const name = path.split("/").pop() ?? "link";
    if (/\.(jpe?g|png|webp)$/.test(path)) return [{ kind: "image", url, name }];
    if (/\.(mp4|webm|mov)$/.test(path)) {
      const mime = path.endsWith(".mov") ? "video/quicktime" : `video/${path.split(".").pop()}`;
      return [{ kind: "video", url, name, mime }];
    }
    return [];
  });
}

/** The reverse direction: rebuilds the user's message when an old chat is opened. */
export function toPrompt(input: AgentRequest["input"]): Prompt {
  if (typeof input === "string") return { text: input, attachments: [] };
  const content = input.flatMap((message) => message.content);
  return {
    text: content.flatMap((part) => (part.type === "input_text" ? [part.text] : [])).join("\n"),
    attachments: content.flatMap((part): Attachment[] => {
      if (part.type === "input_image") return [{ kind: "image", url: part.image_url, name: "Photo" }];
      if (part.type === "input_file") return [{ kind: "video", url: part.file_url, name: "Video", mime: part.mime_type ?? "video/mp4" }];
      if (part.type === "fal.input_artifact") {
        return [{ kind: "artifact", url: "", name: "Earlier result", artifactId: part.artifact_id }];
      }
      return [];
    }),
  };
}
