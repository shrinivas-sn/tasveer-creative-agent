// Everything the browser says to our own server.
import type { Attachment, ChatRequest, Exchange, Turn } from "./types";

/** The server said no, with a sentence for the user. Trying again won't help by itself. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const CODE = "tasveer-access-code";
export const saveAccessCode = (code: string) => localStorage.setItem(CODE, code);

async function call(path: string, method = "GET", body?: unknown, signal?: AbortSignal) {
  const response = await fetch(path, {
    method,
    signal,
    headers: { "Content-Type": "application/json", "x-access-code": localStorage.getItem(CODE) ?? "" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({ error: undefined }));
    throw new ApiError(error ?? "Something went wrong. Try again.", response.status);
  }
  return response;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const MAX_DROPS = 5;

/**
 * Follows a run until it stops, and calls onTurn with each new state.
 * If the connection drops, it reconnects to the same run. It never starts a second one:
 * before the first reply it repeats the request with the same key, and after it, it asks for the run by id.
 */
export async function follow(
  start: { request: ChatRequest } | { responseId: string },
  onTurn: (turn: Turn) => void,
  signal: AbortSignal,
): Promise<void> {
  let responseId = "responseId" in start ? start.responseId : undefined;
  let drops = 0;
  while (!signal.aborted) {
    try {
      const response = responseId
        ? await call(`/api/responses/${responseId}`, "GET", undefined, signal)
        : await call("/api/chat", "POST", (start as { request: ChatRequest }).request, signal);
      for await (const line of lines(response)) {
        if ("error" in line && !("responseId" in line)) throw new ApiError(line.error as string, 502);
        const turn = line as Turn;
        responseId = turn.responseId;
        drops = 0;
        if (signal.aborted) return;
        onTurn(turn);
        if (turn.state !== "working") return;
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiError) throw error;
    }
    drops += 1;
    if (drops > MAX_DROPS) throw new Error("You seem to be offline. The agent may still be working, so try again.");
    await pause(500 * 2 ** (drops - 1));
  }
}

async function* lines(response: Response): AsyncGenerator<Turn | { error: string }> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const complete = buffer.split("\n");
    buffer = complete.pop()!; // the last piece may be half a line
    for (const line of complete) if (line) yield JSON.parse(line);
  }
}

export async function answer(responseId: string, body: { requestId: string; answer: unknown; requestKey: string }) {
  await call(`/api/responses/${responseId}/answer`, "POST", body);
}

export async function cancel(responseId: string) {
  await call(`/api/responses/${responseId}/cancel`, "POST", {});
}

/** Rejects with status 401 when the visitor still needs the access code. */
export async function checkAccess() {
  await call("/api/access");
}

export async function openChat(id: string, signal: AbortSignal): Promise<Exchange[]> {
  return (await (await call(`/api/conversations/${id}`, "GET", undefined, signal)).json()).exchanges;
}

export async function deleteChat(id: string) {
  await call(`/api/conversations/${id}`, "DELETE");
}

export async function chatCost(id: string): Promise<{ usd: number; partial: boolean }> {
  return (await call(`/api/conversations/${id}/cost`)).json();
}

export async function upload(file: File): Promise<Attachment> {
  const details = { name: file.name, type: file.type, size: file.size };
  const { uploadUrl, fileUrl } = await (await call("/api/upload", "POST", details)).json();
  const sent = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
  if (!sent.ok) throw new Error("The upload didn't finish. Try again.");
  const kind = file.type.startsWith("video/") ? "video" : "image";
  return { kind, url: fileUrl, name: file.name, mime: file.type };
}
