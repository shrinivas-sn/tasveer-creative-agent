// The shapes the browser works with. The server turns fal's detailed response
// into a `Turn`, so the UI never depends on the alpha SDK's own types.

export type Media = {
  id: string;
  kind: "image" | "video" | "audio" | "file";
  url: string;
};

export type Step = {
  id: string;
  label: string;
  state: "waiting" | "running" | "done" | "failed";
  percent?: number;
  error?: string;
};

export type Ask =
  | {
      requestId: string;
      kind: "questions";
      prompt: string;
      questions: {
        id: string;
        text: string;
        multiple: boolean;
        allowText: boolean;
        options: { id: string; label: string; description?: string }[];
      }[];
    }
  | { requestId: string; kind: "approval"; prompt: string; canReject: boolean };

export type Turn = {
  responseId: string;
  conversationId: string;
  state: "working" | "needs-you" | "done" | "failed" | "stopped";
  activity: string; // one line for the progress card, such as "Thinking"
  text: string;
  plan: string[];
  steps: Step[];
  media: Media[];
  asks: Ask[];
  error?: string;
};

export type Attachment = {
  kind: "image" | "video" | "artifact"; // artifact = an earlier result in this chat
  url: string;
  name: string;
  mime?: string;
  artifactId?: string;
};

export type Shape = "auto" | "1:1" | "9:16" | "16:9";

export type Prompt = { text: string; attachments: Attachment[] };

export type ChatRequest = Prompt & {
  conversationId?: string;
  shape: Shape;
  checkFirst: boolean;
  /** Same key on a retry means fal does not start (or charge for) a second run. */
  requestKey: string;
};

/** One thing the user asked, and what the agent did about it. */
export type Exchange = {
  key: string;
  prompt: Prompt;
  turn?: Turn;
  error?: string;
};
