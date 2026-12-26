import { type FormEvent, useEffect, useRef, useState } from "react";
import { upload } from "@/lib/api";
import type { Attachment, Prompt, Shape } from "@/lib/types";

const SHAPES: { value: Shape; label: string }[] = [
  { value: "auto", label: "Any shape" },
  { value: "1:1", label: "Square, for posts" },
  { value: "9:16", label: "Tall, for reels and stories" },
  { value: "16:9", label: "Wide, for YouTube" },
];

type Props = {
  busy: boolean;
  editing?: Attachment;
  onCancelEdit: () => void;
  shape: Shape;
  onShape: (shape: Shape) => void;
  checkFirst: boolean;
  onCheckFirst: (value: boolean) => void;
  onSend: (prompt: Prompt) => void;
};

export function Composer(props: Props) {
  const { busy, editing, onSend } = props;
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string>();
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) box.current?.focus();
  }, [editing]);

  const add = async (list: Iterable<File>) => {
    setError(undefined);
    for (const file of list) {
      setUploading((n) => n + 1);
      try {
        const attachment = await upload(file);
        setFiles((all) => [...all, attachment]);
      } catch (problem) {
        setError(`${file.name}: ${(problem as Error).message}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const ready = text.trim() !== "" && !busy && uploading === 0;
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!ready) return;
    onSend({ text: text.trim(), attachments: editing ? [editing, ...files] : files });
    setText("");
    setFiles([]);
  };

  return (
    <form
      className="composer"
      onSubmit={submit}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void add(event.dataTransfer.files);
      }}
    >
      {(editing || files.length > 0 || uploading > 0) && (
        <div className="chips">
          {editing && (
            <span className="chip">
              Changing this {editing.name}
              <button type="button" aria-label="Stop changing this result" onClick={props.onCancelEdit}>
                ×
              </button>
            </span>
          )}
          {files.map((file) => (
            <span className="chip" key={file.url}>
              {file.name}
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((all) => all.filter((f) => f !== file))}>
                ×
              </button>
            </span>
          ))}
          {uploading > 0 && <span className="chip">Uploading…</span>}
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <textarea
        ref={box}
        aria-label="Describe what you want"
        rows={2}
        value={text}
        placeholder={editing ? "What should change? For example: make the background light blue" : "Describe the photo or video you want, or paste a link to one"}
        onChange={(event) => setText(event.target.value)}
        onPaste={(event) => {
          if (event.clipboardData.files.length) void add(event.clipboardData.files);
        }}
        onKeyDown={(event) => {
          // isComposing: Enter also confirms a word in Indic and other keyboards, so don't send then.
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className="controls">
        <button type="button" onClick={() => picker.current?.click()}>
          Add photo or video
        </button>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          aria-label="Files to attach"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
          onChange={(event) => {
            void add([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
        <select aria-label="Shape" value={props.shape} onChange={(event) => props.onShape(event.target.value as Shape)}>
          {SHAPES.map((shape) => (
            <option key={shape.value} value={shape.value}>
              {shape.label}
            </option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={props.checkFirst} onChange={(event) => props.onCheckFirst(event.target.checked)} />
          Ask me before making anything
        </label>
        <button className="primary" disabled={!ready}>
          {busy ? "Working…" : "Send"}
        </button>
      </div>
    </form>
  );
}
