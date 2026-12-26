// The list of past chats lives in this browser. What was said in them lives at fal.
// Everyone shares one fal account, so asking fal for "all chats" would show other people's.

export type ChatSummary = { id: string; title: string; updatedAt: number };

const KEY = "tasveer-chats";

export function loadChats(): ChatSummary[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveChats(chats: ChatSummary[]) {
  localStorage.setItem(KEY, JSON.stringify(chats.slice(0, 100)));
}

/** Moves the chat to the top, keeping its first title. */
export function touchChat(chats: ChatSummary[], id: string, title: string): ChatSummary[] {
  const known = chats.find((chat) => chat.id === id);
  const summary = { id, title: known?.title ?? title.slice(0, 60), updatedAt: Date.now() };
  return [summary, ...chats.filter((chat) => chat.id !== id)];
}
