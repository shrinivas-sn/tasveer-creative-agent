import { useState } from "react";
import type { Ask, Exchange, Media, Step } from "@/lib/types";
import { AskCard } from "./AskCard";
import { MediaCard } from "./MediaCard";

type Props = {
  exchange: Exchange;
  locked: boolean; // another run is going, so no new one may start
  onReply: (requestId: string, value: unknown) => Promise<void>;
  onStop: () => Promise<void>;
  onRetry: () => void;
  onEdit: (media: Media) => void;
  onAnimate: (media: Media) => void;
  onShown: () => void;
};

/** One request from the user with everything the agent did for it. */
export function ExchangeView({ exchange, locked, onReply, onStop, onRetry, onEdit, onAnimate, onShown }: Props) {
  const { prompt, turn, error } = exchange;
  const working = !error && (!turn || turn.state === "working");
  const problem = error ?? turn?.error;

  return (
    <article className="exchange">
      <div className="user">
        {prompt.attachments.map((file, n) =>
          file.url && !file.mime?.startsWith("video/") ? (
            <img key={n} src={file.url} alt={file.name} />
          ) : (
            <span key={n} className="chip">
              {file.name}
            </span>
          ),
        )}
        <p>{prompt.text}</p>
      </div>

      <div className="agent">
        {turn?.text && <p className="text">{turn.text}</p>}
        {turn && turn.plan.length > 0 && (
          <ol className="plan" aria-label="Plan">
            {turn.plan.map((step, n) => (
              <li key={n}>{step}</li>
            ))}
          </ol>
        )}
        {working && <Progress activity={turn?.activity ?? "Sending"} steps={turn?.steps ?? []} onStop={turn && onStop} />}
        {turn && turn.media.length > 0 && (
          <div className="media">
            {turn.media.map((media) => (
              <MediaCard key={media.id} media={media} locked={locked} onEdit={onEdit} onAnimate={onAnimate} onShown={onShown} />
            ))}
          </div>
        )}
        {turn?.state === "needs-you" &&
          turn.asks.map((ask: Ask) => <AskCard key={ask.requestId} ask={ask} onReply={(value) => onReply(ask.requestId, value)} />)}
        {turn?.state === "stopped" && <p className="quiet">Stopped. Anything already made was still charged.</p>}
        {problem && (
          <div className="error" role="alert">
            <p>{problem}</p>
            <button disabled={locked} onClick={onRetry}>
              Try again
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function Progress({ activity, steps, onStop }: { activity: string; steps: Step[]; onStop?: () => Promise<void> }) {
  const [stopping, setStopping] = useState(false);
  const stop = async () => {
    setStopping(true);
    // If it fails, the button comes back so the user can press it again.
    await onStop?.().catch(() => setStopping(false));
  };
  return (
    <div className="progress" role="status">
      <div className="progress-top">
        <span>{stopping ? "Stopping" : activity}…</span>
        {onStop && (
          <button onClick={stop} disabled={stopping}>
            Stop
          </button>
        )}
      </div>
      {steps.map((step) => (
        <div key={step.id} className={`step ${step.state}`}>
          <span>{step.label}</span>
          {step.state === "running" && <progress max={100} value={step.percent} aria-label={step.label} />}
          {step.state === "done" && <span>Done</span>}
          {step.state === "waiting" && <span>Next</span>}
          {step.state === "failed" && <span>{step.error ?? "Didn't work"}</span>}
        </div>
      ))}
    </div>
  );
}
