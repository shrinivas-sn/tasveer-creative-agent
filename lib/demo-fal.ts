import type { AgentOutputItem, AgentRequest, AgentResponse } from "@fal-ai/client";

/**
 * Demo mode: a stand-in for fal's servers, used with `npm run demo` and by the tests.
 * It replaces only `fetch`, so the real SDK, routes and UI all run. No AI is called.
 * Words in the request pick the story: "poster" asks questions, "video" returns a video,
 * "fail" fails, and "check" asks for approval first.
 */

type Run = {
  id: string;
  conversationId: string;
  input: AgentRequest["input"];
  startedAt: number;
  ask: "questions" | "approval" | null;
  answeredAt?: number;
  rejected?: boolean;
  cancelledAt?: number;
};

type Store = { runs: Map<string, Run>; byKey: Map<string, string>; files: Map<string, Blob> };
const globals = globalThis as { demoStore?: Store };
// Next.js bundles each route on its own, so shared state has to live on globalThis.
export const demoStore = (globals.demoStore ??= { runs: new Map(), byKey: new Map(), files: new Map() });

const TICK = 100; // ms between snapshots
const WORK = Number(process.env.DEMO_MS ?? 3600); // ms a pretend generation takes

export const demoFetch: typeof fetch = async (target, init) => {
  const url = new URL(String(target));
  const path = url.pathname.replace("/api/agent-v2/sdk", "");
  const method = init?.method ?? "GET";
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  const [, resource, id, action] = path.split("/");

  if (method === "POST" && path === "/responses") {
    const key = new Headers(init?.headers).get("idempotency-key") ?? crypto.randomUUID();
    const existing = demoStore.runs.get(demoStore.byKey.get(key) ?? "");
    const run = existing ?? startRun(body);
    demoStore.byKey.set(key, run.id);
    return Response.json(snapshot(run));
  }

  if (resource === "responses") {
    const run = demoStore.runs.get(id);
    if (!run) return notFound();
    if (action === "cancel") run.cancelledAt ??= Date.now();
    if (action === "input") {
      run.answeredAt ??= Date.now();
      run.rejected = body.answer.decision === "reject";
    }
    return url.searchParams.get("stream") ? eventStream(run) : Response.json(snapshot(run));
  }

  if (resource === "conversations") {
    const runs = [...demoStore.runs.values()].filter((run) => run.conversationId === id);
    if (!runs.length) return notFound();
    if (method === "DELETE") {
      runs.forEach((run) => demoStore.runs.delete(run.id));
      return Response.json({ id, deleted: true });
    }
    if (action === "items") {
      const data = runs.map((run, n) => ({
        id: `in_${run.id}`,
        response_id: run.id,
        sequence_number: n,
        type: "input",
        input: run.input,
      }));
      return Response.json({ data, next_cursor: null });
    }
    if (action === "generation-summary") {
      return Response.json({ totalCostNanoUsd: 0, unpricedRequestCount: 0, totalCount: runs.length });
    }
    return Response.json({ id, title: null, active_response_ids: [] });
  }
  return notFound();
};

function notFound() {
  return Response.json({ error: { code: "not_found", message: "Not found" } }, { status: 404 });
}

function textOf(input: AgentRequest["input"]) {
  if (typeof input === "string") return input;
  return input[0].content.map((part) => (part.type === "input_text" ? part.text : "")).join(" ");
}

function startRun(request: AgentRequest): Run {
  const text = textOf(request.input).toLowerCase();
  const checkFirst = request.fal?.generation_settings_overrides?.reviewBeforeGenerating;
  const run: Run = {
    id: `resp_${crypto.randomUUID()}`,
    conversationId: request.conversation ?? `conv_${crypto.randomUUID()}`,
    input: request.input,
    startedAt: Date.now(),
    ask: text.includes("poster") ? "questions" : checkFirst ? "approval" : null,
  };
  demoStore.runs.set(run.id, run);
  return run;
}

/** The state of a run is worked out from the clock, so a dropped stream can always resume. */
function snapshot(run: Run): AgentResponse {
  const text = textOf(run.input).toLowerCase();
  const waiting = run.ask !== null && run.answeredAt === undefined;
  const workStart = run.answeredAt ?? run.startedAt;
  const now = run.cancelledAt ?? Date.now();
  const elapsed = waiting ? 0 : Math.min(now - workStart, WORK);
  const finished = !waiting && elapsed >= WORK;
  const fails = text.includes("fail");
  const isVideo = /video|animate/.test(text);

  const output: AgentOutputItem[] = [];
  const say = (id: string, sentence: string) =>
    output.push({
      id: `${run.id}_${id}`,
      type: "message",
      role: "assistant",
      status: "completed",
      content: [{ type: "output_text", text: sentence, annotations: [] }],
    });

  if (run.ask === "questions") {
    say("hello", "Happy to. Two quick questions so I get it right the first time.");
    output.push({
      id: `${run.id}_ask`,
      type: "fal.input_request",
      kind: "clarification",
      status: waiting ? "pending" : "answered",
      prompt: "A few details for your poster",
      questions: [
        { id: "shop", text: "What is the shop called, and what is the offer?", multiple: false, options: [], allow_text: true },
        {
          id: "festival",
          text: "Which festival is it for?",
          multiple: false,
          allow_text: true,
          options: [
            { id: "sankranti", label: "Sankranti" },
            { id: "ugadi", label: "Ugadi" },
            { id: "diwali", label: "Diwali" },
          ],
        },
      ],
    });
  }
  if (run.ask === "approval") {
    output.push({
      id: `${run.id}_ask`,
      type: "fal.input_request",
      kind: "approval",
      status: waiting ? "pending" : "answered",
      prompt: `I'm ready to make ${isVideo ? "one 5-second video" : "one image"}. Go ahead?`,
      target: { item_id: `${run.id}_op`, revision: 1 },
      accepted_answers: ["approve", "reject"],
    });
  }

  if (!waiting && run.rejected) {
    say("ok", "No problem, I haven't made anything. Tell me what to change.");
  } else if (!waiting) {
    const words = "On it. I'll keep the subject as it is and change only what you asked for.".split(" ");
    say("work", words.slice(0, 1 + Math.floor(elapsed / 100)).join(" "));
    if (elapsed > WORK / 4) {
      output.push({
        id: `${run.id}_op`,
        type: "fal.operation",
        kind: "generation",
        name: isVideo ? "Making the video" : "Making the image",
        status: finished ? (fails ? "failed" : "completed") : run.cancelledAt ? "cancelled" : "in_progress",
        artifact_ids: [],
        error: finished && fails ? { code: "demo", message: "The model rejected the photo." } : null,
        progress: { completed: Math.round((100 * elapsed) / WORK), total: 100 },
      });
    }
    if (finished && !fails) {
      const file = isVideo
        ? { role: "output", url: "/demo/sample.mp4", mime_type: "video/mp4" }
        : { role: "output", url: "/demo/sample.svg", mime_type: "image/svg+xml" };
      output.push({
        id: `${run.id}_art`,
        type: "fal.artifact",
        kind: "media",
        media_type: isVideo ? "video" : "image",
        revision: 1,
        files: [file],
      });
      say("done", "Here it is. Want another version or a different background?");
    }
  }

  const rejected = !waiting && run.rejected === true;
  const over = finished || rejected || run.cancelledAt !== undefined;
  const status = !over ? "in_progress" : rejected ? "completed" : !finished ? "cancelled" : fails ? "failed" : "completed";
  return {
    id: run.id,
    status,
    output,
    error: status === "failed" ? { code: "demo", message: "The model rejected the photo. Try another one." } : null,
    usage: null,
    fal: {
      conversation_id: run.conversationId,
      phase: over ? "finished" : waiting ? "waiting_for_input" : "running",
      sequence_number: waiting ? 1 : over ? 1000 : 2 + Math.floor(elapsed / TICK),
      pending_input_ids: waiting ? [`${run.id}_ask`] : [],
      final_artifact_ids: [],
    },
  };
}

function eventStream(run: Run): Response {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        timer = setInterval(() => {
          const response = snapshot(run);
          const event = {
            type: "response.updated",
            sequence_number: response.fal.sequence_number,
            response_id: run.id,
            response,
          };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          if (response.fal.phase !== "running") {
            clearInterval(timer);
            controller.close();
          }
        }, TICK);
      },
      cancel: () => clearInterval(timer),
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
}
