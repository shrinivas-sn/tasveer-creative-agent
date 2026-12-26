import { agent, explain, failure, refuse } from "@/lib/server";

/** Sends the user's answer or approval. The browser then follows the same run again. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = refuse(request);
  if (refused) return refused;
  try {
    const { requestId, answer, requestKey } = await request.json();
    await agent().responses.answer(
      (await params).id,
      { input_request_id: requestId, answer },
      { idempotencyKey: requestKey },
    );
    return Response.json({ ok: true });
  } catch (error) {
    const { message, status } = explain(error);
    return failure(message, status);
  }
}
