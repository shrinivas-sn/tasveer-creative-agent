import { type FormEvent, useState } from "react";
import type { Ask } from "@/lib/types";

/** The agent's question or approval, as buttons and boxes in the thread. */
export function AskCard({ ask, onReply }: { ask: Ask; onReply: (value: unknown) => Promise<void> }) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  const reply = async (value: unknown) => {
    setSending(true);
    setError(undefined);
    try {
      await onReply(value);
    } catch (problem) {
      setError((problem as Error).message);
      setSending(false);
    }
  };

  if (ask.kind === "approval") {
    return (
      <div className="ask">
        <p>{ask.prompt}</p>
        <div className="options">
          <button className="primary" disabled={sending} onClick={() => reply({ kind: "approval", decision: "approve" })}>
            Go ahead
          </button>
          {ask.canReject && (
            <button disabled={sending} onClick={() => reply({ kind: "approval", decision: "reject" })}>
              Don't make it
            </button>
          )}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    );
  }

  const answered = ask.questions.every((q) => picked[q.id]?.length || typed[q.id]?.trim());
  const toggle = (questionId: string, optionId: string, multiple: boolean) => {
    const now = picked[questionId] ?? [];
    const without = now.filter((id) => id !== optionId);
    const next = now.includes(optionId) ? without : multiple ? [...now, optionId] : [optionId];
    setPicked({ ...picked, [questionId]: next });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void reply({
      kind: "answers",
      answers: ask.questions.map((q) => ({
        question_id: q.id,
        selected_option_ids: picked[q.id] ?? [],
        ...(typed[q.id]?.trim() ? { text: typed[q.id].trim() } : {}),
      })),
    });
  };

  return (
    <form className="ask" onSubmit={submit}>
      <p>{ask.prompt}</p>
      {ask.questions.map((q) => (
        <fieldset key={q.id}>
          <legend>{q.text}</legend>
          <div className="options">
            {q.options.map((option) => (
              <button
                type="button"
                key={option.id}
                title={option.description}
                aria-pressed={picked[q.id]?.includes(option.id) ?? false}
                onClick={() => toggle(q.id, option.id, q.multiple)}
              >
                {option.label}
              </button>
            ))}
          </div>
          {q.allowText && (
            <input
              aria-label={q.text}
              value={typed[q.id] ?? ""}
              placeholder={q.options.length ? "Or type your own" : "Type your answer"}
              onChange={(event) => setTyped({ ...typed, [q.id]: event.target.value })}
            />
          )}
        </fieldset>
      ))}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={!answered || sending}>
        Send answers
      </button>
    </form>
  );
}
