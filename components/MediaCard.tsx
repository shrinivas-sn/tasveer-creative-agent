import type { Media } from "@/lib/types";

type Props = {
  media: Media;
  locked: boolean;
  onEdit: (media: Media) => void;
  onAnimate: (media: Media) => void;
  onShown: () => void;
};

export function MediaCard({ media, locked, onEdit, onAnimate, onShown }: Props) {
  return (
    <figure className="result">
      {media.kind === "image" && <img src={media.url} alt="Result" onLoad={onShown} />}
      {media.kind === "video" && <video src={media.url} controls playsInline loop onLoadedMetadata={onShown} />}
      {media.kind === "audio" && <audio src={media.url} controls />}
      {media.kind === "file" && <p>Your file is ready to download.</p>}
      <figcaption>
        <button onClick={() => download(media)}>Download</button>
        {(media.kind === "image" || media.kind === "video") && (
          <button disabled={locked} onClick={() => onEdit(media)}>
            Change something
          </button>
        )}
        {media.kind === "image" && (
          <button disabled={locked} onClick={() => onAnimate(media)}>
            Make it a video
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** Browsers ignore the download attribute on another site's files, so fetch the file first. */
async function download(media: Media) {
  try {
    const blob = await (await fetch(media.url)).blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `tasveer-${media.id.slice(-6)}.${blob.type.split("/")[1]?.split("+")[0] || "bin"}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  } catch {
    window.open(media.url, "_blank", "noopener");
  }
}
