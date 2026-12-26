import { agent, explain, failure, refuse } from "@/lib/server";

/** Closing the page does not stop a run, so Stop has to tell fal. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = refuse(request);
  if (refused) return refused;
  try {
    await agent().responses.cancel((await params).id);
    return Response.json({ ok: true });
  } catch (error) {
    const { message, status } = explain(error);
    return failure(message, status);
  }
}
