import type { AgentConversationItem } from "@fal-ai/client";
import { toPrompt } from "@/lib/request";
import { agent, explain, failure, refuse } from "@/lib/server";
import { toTurn } from "@/lib/turn";
import type { Exchange } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };

/** Rebuilds a past chat from fal, so the app needs no database of its own. */
export async function GET(request: Request, { params }: Context) {
  const refused = refuse(request);
  if (refused) return refused;
  const { id } = await params;
  try {
    const fal = agent();
    const items: AgentConversationItem[] = [];
    let cursor: string | undefined;
    do {
      const page = await fal.conversations.items.list(id, { cursor, limit: 100 });
      items.push(...page.data);
      cursor = page.next_cursor ?? undefined;
    } while (cursor && items.length < 1000);

    // Each user message starts one response. Reading the response gives its status and errors too.
    const inputs = items.filter((item) => item.type === "input");
    const exchanges = await Promise.all(
      inputs.map(async (item): Promise<Exchange> => {
        const prompt = toPrompt(item.input);
        if (!item.response_id) return { key: item.id, prompt };
        const response = await fal.responses.retrieve(item.response_id);
        return { key: item.id, prompt, turn: toTurn(response) };
      }),
    );
    return Response.json({ exchanges });
  } catch (error) {
    const { message, status } = explain(error);
    return failure(message, status);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const refused = refuse(request);
  if (refused) return refused;
  try {
    await agent().conversations.delete((await params).id);
    return Response.json({ ok: true });
  } catch (error) {
    const { message, status } = explain(error);
    return failure(message, status);
  }
}
