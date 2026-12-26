import { agent, explain, failure, refuse } from "@/lib/server";

/** What the pictures and videos in this chat have cost so far. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = refuse(request);
  if (refused) return refused;
  try {
    const summary = await agent().conversations.generationSummary((await params).id);
    return Response.json({
      usd: summary.totalCostNanoUsd / 1_000_000_000,
      partial: summary.unpricedRequestCount > 0, // some runs have no price yet
    });
  } catch (error) {
    const { message, status } = explain(error);
    return failure(message, status);
  }
}
