import { createHash, timingSafeEqual } from "node:crypto";
import { AgentRequestError, createFalClient, type AgentResponseView } from "@fal-ai/client";
import { demoFetch } from "./demo-fal";
import { toTurn } from "./turn";

export const DEMO = process.env.DEMO === "1";

/** The key stays in this file, on the server. In demo mode only the network layer is swapped. */
export function agent() {
  return createFalClient(
    DEMO ? { credentials: "demo", fetch: demoFetch } : { credentials: process.env.FAL_KEY ?? "" },
  ).agent;
}

/** Returns a response to send back when the visitor may not use the app, or null when they may. */
export function refuse(request: Request): Response | null {
  const code = process.env.ACCESS_CODE;
  if (code) {
    const digest = (value: string) => createHash("sha256").update(value).digest();
    const given = request.headers.get("x-access-code") ?? "";
    if (!timingSafeEqual(digest(given), digest(code))) return failure("This app needs an access code.", 401);
  }
  if (!DEMO && !process.env.FAL_KEY) {
    return failure("The app isn't set up yet: FAL_KEY is missing on the server.", 503);
  }
  return null;
}

export function failure(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

/** A sentence a visitor can act on, in place of the raw error. The raw one goes to the server log. */
export function explain(error: unknown): { message: string; status: number } {
  console.error(error);
  const status = error instanceof AgentRequestError ? error.status : undefined;
  switch (status) {
    case 401:
      return { message: "The app's fal key was not accepted. The owner needs to check it.", status: 502 };
    case 402:
      return { message: "The app's fal account is out of credit. The owner needs to top it up.", status: 502 };
    case 403:
      return { message: "The app's fal account can't do this. It may be out of credit, or its key may lack Agent access.", status: 502 };
    case 404:
      return { message: "This chat is no longer available.", status: 404 };
    case 400:
    case 422:
      return { message: `The request was not accepted: ${(error as Error).message}`, status: 400 };
    case 429:
      return { message: "Too many requests right now. Try again in a minute.", status: 429 };
    default:
      return { message: "Couldn't reach fal just now. Try again in a moment.", status: 502 };
  }
}

/**
 * Sends each snapshot to the browser as one line of JSON.
 * If the visitor leaves, only this stream ends. The run goes on at fal and can be picked up again.
 */
export function streamTurns(snapshots: AsyncIterable<AgentResponseView>): Response {
  const encoder = new TextEncoder();
  let open = true;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (value: unknown) => {
        if (open) controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      };
      try {
        for await (const snapshot of snapshots) send(toTurn(snapshot));
      } catch (error) {
        if (open) send({ error: explain(error).message });
      }
      if (open) controller.close();
      open = false;
    },
    cancel() {
      open = false;
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
