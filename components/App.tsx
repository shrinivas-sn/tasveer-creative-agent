"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { answer, ApiError, cancel, chatCost, checkAccess, deleteChat, follow, openChat, saveAccessCode } from "@/lib/api";
import { type ChatSummary, loadChats, saveChats, touchChat } from "@/lib/history";
import type { Attachment, ChatRequest, Exchange, Media, Prompt, Shape, Turn } from "@/lib/types";
import { AccessCode } from "./AccessCode";
import { Composer } from "./Composer";
import { ExchangeView } from "./ExchangeView";
import { Sidebar } from "./Sidebar";
import { Starters } from "./Starters";

export function App({ demo }: { demo: boolean }) {
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [chatId, setChatId] = useState<string>();
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [cost, setCost] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [locked, setLocked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState<Attachment>();
  const [shape, setShape] = useState<Shape>("auto");
  const [checkFirst, setCheckFirst] = useState(false);

  // Aborted when the user leaves a chat. That stops our watching, not the agent's work.
  const watching = useRef(new AbortController());
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => setChats(loadChats()), []);

  // Ask for the access code, or report a missing key, before the visitor does any work.
  useEffect(() => {
    checkAccess().catch((error) => {
      if (error instanceof ApiError && error.status === 401) setLocked(true);
      else setNotice((error as Error).message);
    });
  }, []);

  const last = exchanges.at(-1);
  const busy = last !== undefined && !last.error && (!last.turn || last.turn.state === "working");

  // Keep the newest message in view when something is added, not on every streamed word.
  useEffect(() => {
    // Braces matter: current Chrome returns a promise here, and an effect may only return a clean-up.
    end.current?.scrollIntoView?.({ block: "end" });
  }, [exchanges.length, last?.turn?.state]);

  // A picture has no height until it loads, so without this its buttons stay below the screen.
  const showEnd = () => end.current?.scrollIntoView?.({ block: "end" });

  const patch = useCallback((key: string, change: Partial<Exchange>) => {
    setExchanges((all) => all.map((one) => (one.key === key ? { ...one, ...change } : one)));
  }, []);

  /** Watches one run to its end and keeps the matching exchange up to date. */
  const watch = useCallback(
    async (key: string, start: Parameters<typeof follow>[0], title: string) => {
      const { signal } = watching.current;
      patch(key, { error: undefined });
      let known: string | undefined;
      const onTurn = (turn: Turn) => {
        patch(key, { turn });
        if (known === turn.conversationId) return;
        known = turn.conversationId;
        setChatId(known);
        const next = touchChat(loadChats(), known, title);
        saveChats(next);
        setChats(next);
      };
      try {
        await follow(start, onTurn, signal);
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) setLocked(true);
        patch(key, { error: (error as Error).message });
        return;
      }
      if (!known || signal.aborted) return;
      // The cost line is extra. If it can't load, the result must not look like a failure.
      const cost = await chatCost(known).catch(() => undefined);
      if (cost && !signal.aborted) setCost(`${cost.partial ? "At least " : ""}$${cost.usd.toFixed(2)} used in this chat`);
    },
    [patch],
  );

  const send = useCallback(
    (prompt: Prompt) => {
      const key = crypto.randomUUID();
      const request: ChatRequest = { ...prompt, conversationId: chatId, shape, checkFirst, requestKey: key };
      setEditing(undefined);
      setNotice(undefined);
      setExchanges((all) => [...all, { key, prompt }]);
      void watch(key, { request }, prompt.text);
    },
    [chatId, shape, checkFirst, watch],
  );

  const retry = (exchange: Exchange) => {
    // Still running as far as we know: look again. Otherwise ask afresh, which is a new run.
    if (exchange.turn?.state === "working") {
      void watch(exchange.key, { responseId: exchange.turn.responseId }, exchange.prompt.text);
    } else if (!exchange.turn) {
      const request: ChatRequest = { ...exchange.prompt, conversationId: chatId, shape, checkFirst, requestKey: exchange.key };
      void watch(exchange.key, { request }, exchange.prompt.text);
    } else {
      send(exchange.prompt);
    }
  };

  const reply = async (exchange: Exchange, requestId: string, value: unknown) => {
    const { responseId } = exchange.turn!;
    // One key per question: pressing twice, or again after an error, still counts once.
    await answer(responseId, { requestId, answer: value, requestKey: `answer-${requestId}` });
    patch(exchange.key, { turn: { ...exchange.turn!, state: "working", asks: [], activity: "Thinking" } });
    void watch(exchange.key, { responseId }, exchange.prompt.text);
  };

  const leave = () => {
    watching.current.abort();
    watching.current = new AbortController();
    setExchanges([]);
    setChatId(undefined);
    setCost(undefined);
    setNotice(undefined);
    setEditing(undefined);
    setMenuOpen(false);
  };

  const open = async (id: string) => {
    leave();
    setChatId(id);
    const { signal } = watching.current;
    setNotice("Opening the chat…");
    try {
      const past = await openChat(id, signal);
      if (signal.aborted) return;
      setExchanges(past);
      setNotice(undefined);
      const running = past.at(-1);
      if (running?.turn?.state === "working") {
        void watch(running.key, { responseId: running.turn.responseId }, running.prompt.text);
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) setLocked(true);
      setNotice((error as Error).message);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this chat and what was said in it? This can't be undone.")) return;
    try {
      await deleteChat(id);
    } catch (error) {
      // Already gone at fal is fine; anything else keeps the chat in the list.
      if (!(error instanceof ApiError && error.status === 404)) return setNotice((error as Error).message);
    }
    const next = chats.filter((chat) => chat.id !== id);
    saveChats(next);
    setChats(next);
    if (id === chatId) leave();
  };

  const edit = (media: Media) => {
    setEditing({ kind: "artifact", url: media.url, name: media.kind, mime: `${media.kind}/*`, artifactId: media.id });
  };
  const animate = (media: Media) => {
    send({
      text: "Turn this image into a 5-second video with gentle, natural movement.",
      attachments: [{ kind: "artifact", url: media.url, name: "image", mime: "image/*", artifactId: media.id }],
    });
  };

  if (locked) {
    return (
      <AccessCode
        onSubmit={async (code) => {
          saveAccessCode(code);
          await checkAccess(); // throws on a wrong code, and the form says so
          setLocked(false);
          if (last?.error) retry(last); // carry on with what they had asked for
        }}
      />
    );
  }

  return (
    <div className="app">
      <Sidebar chats={chats} current={chatId} open={menuOpen} onNew={leave} onOpen={open} onDelete={remove} onClose={() => setMenuOpen(false)} />
      <main className="main">
        <header className="top">
          <button className="menu" aria-label="Show past chats" onClick={() => setMenuOpen(true)}>
            ☰
          </button>
          <span className="cost">{demo ? "" : cost}</span>
        </header>
        {demo && <p className="demo">Demo mode: sample pictures only, no AI is running.</p>}

        <div className="thread">
          {exchanges.length === 0 && !notice && <Starters onPick={send} />}
          {notice && <p className="notice" role="status">{notice}</p>}
          {exchanges.map((exchange) => (
            <ExchangeView
              key={exchange.key}
              exchange={exchange}
              locked={busy}
              onReply={(requestId, value) => reply(exchange, requestId, value)}
              onStop={() => cancel(exchange.turn!.responseId)}
              onRetry={() => retry(exchange)}
              onEdit={edit}
              onAnimate={animate}
              onShown={showEnd}
            />
          ))}
          <div ref={end} />
        </div>

        <Composer
          busy={busy}
          editing={editing}
          onCancelEdit={() => setEditing(undefined)}
          shape={shape}
          onShape={setShape}
          checkFirst={checkFirst}
          onCheckFirst={setCheckFirst}
          onSend={send}
        />
      </main>
    </div>
  );
}
