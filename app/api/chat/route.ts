import { toAgentRequest } from "@/lib/request";
import { agent, failure, refuse, streamTurns } from "@/lib/server";
import type { ChatRequest } from "@/lib/types";

export const maxDuration = 300; // long videos outlive this; the browser then reconnects

/** Starts one agent run and streams its progress. */
export async function POST(request: Request) {
  const refused = refuse(request);
  if (refused) return refused;

  const body = (await request.json().catch(() => ({}))) as ChatRequest;
  let input;
  try {
    input = toAgentRequest(body);
  } catch (error) {
    return failure((error as Error).message, 400);
  }
  return streamTurns(
    agent().stream(input, { idempotencyKey: body.requestKey || undefined, signal: request.signal }),
  );
}
