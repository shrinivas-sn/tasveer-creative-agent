import { agent, refuse, streamTurns } from "@/lib/server";

export const maxDuration = 300;

/** Picks up a run that is already going, after a dropped connection, a reload or an answer. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = refuse(request);
  if (refused) return refused;
  return streamTurns(agent().responses.stream((await params).id, { signal: request.signal }));
}
