import type { AgentArtifact, AgentOperation, AgentPlanBlock, AgentResponse } from "@fal-ai/client";
import type { Ask, Media, Step, Turn } from "./types";

/**
 * Turns one fal Agent snapshot into what the UI shows.
 * Every snapshot is the full state, so the UI replaces the old turn and never appends.
 */
export function toTurn(response: AgentResponse): Turn {
  const messages = response.output.filter((item) => item.type === "message");
  const operations = response.output.filter((item) => item.type === "fal.operation");
  const artifacts = response.output.filter((item) => item.type === "fal.artifact");

  const text = messages
    .map((message) =>
      message.content
        .map((part) => {
          if (part.type === "output_text") return part.text;
          return part.kind === "plan" ? "" : part.fallback_text; // unknown blocks stay readable
        })
        .join(""),
    )
    .filter((paragraph) => paragraph.trim())
    .join("\n\n");

  const plan = messages
    .flatMap((message) => message.content)
    .filter((part): part is AgentPlanBlock => part.type === "fal.block" && part.kind === "plan")
    .at(-1)?.data?.steps?.map((step) => step.label);

  // When the agent marks final results, show those. Otherwise show everything it made.
  const finals = artifacts.filter((a) => response.fal.final_artifact_ids.includes(a.id));

  return {
    responseId: response.id,
    conversationId: response.fal.conversation_id,
    state: turnState(response),
    activity: currentActivity(response),
    text,
    plan: plan ?? [],
    steps: operations.map(toStep),
    media: (finals.length ? finals : artifacts).map(toMedia).filter((m): m is Media => m !== null),
    asks: toAsks(response),
    error: turnError(response),
  };
}

function turnState(response: AgentResponse): Turn["state"] {
  if (response.fal.pending_submission) return "failed";
  if (response.status === "completed" || response.status === "incomplete") return "done";
  if (response.status === "failed") return "failed";
  if (response.status === "cancelled") return "stopped";
  return response.fal.phase === "waiting_for_input" ? "needs-you" : "working";
}

function turnError(response: AgentResponse): string | undefined {
  if (response.fal.pending_submission) return response.fal.pending_submission.error.message;
  if (response.status === "incomplete") {
    return response.error?.message ?? "The agent stopped before it finished everything.";
  }
  return response.error?.message;
}

function currentActivity(response: AgentResponse): string {
  if (response.fal.phase === "cancelling") return "Stopping";
  if (response.fal.phase === "queued") return "Waiting for a free spot";
  const running = response.fal.activities?.findLast((a) => a.status === "running");
  return running?.label || "Thinking";
}

function toStep(operation: AgentOperation): Step {
  const state = {
    queued: "waiting",
    in_progress: "running",
    completed: "done",
    failed: "failed",
    cancelled: "failed",
  } as const;
  const { progress } = operation;
  return {
    id: operation.id,
    label: progress?.message || operation.name,
    state: state[operation.status] ?? "running",
    percent: progress?.total ? Math.round((100 * progress.completed) / progress.total) : undefined,
    error: operation.error?.message,
  };
}

function toMedia(artifact: AgentArtifact): Media | null {
  const files = artifact.files ?? [];
  // An artifact can carry several files (for example a video and its poster). Prefer the real one.
  const file = files.find((f) => f.mime_type.startsWith(`${artifact.media_type}/`)) ?? files[0];
  if (!file) return null;
  const type = file.mime_type.split("/")[0];
  const kind = type === "image" || type === "video" || type === "audio" ? type : "file";
  return { id: artifact.id, kind, url: file.url };
}

function toAsks(response: AgentResponse): Ask[] {
  const asks: Ask[] = [];
  for (const id of response.fal.pending_input_ids) {
    const item = response.output.find((candidate) => candidate.id === id);
    if (item?.type !== "fal.input_request") continue;
    if (item.kind === "approval") {
      const canReject = item.accepted_answers.includes("reject");
      asks.push({ requestId: item.id, kind: "approval", prompt: item.prompt, canReject });
    } else {
      asks.push({
        requestId: item.id,
        kind: "questions",
        prompt: item.prompt,
        questions: item.questions.map((q) => ({
          id: q.id,
          text: q.text,
          multiple: q.multiple,
          allowText: q.allow_text,
          options: q.options,
        })),
      });
    }
  }
  return asks;
}
