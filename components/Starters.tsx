import { useRef, useState } from "react";
import { upload } from "@/lib/api";
import { type Recipe, recipes } from "@/lib/recipes";
import type { Prompt } from "@/lib/types";

/** The first screen: pick what you want, pick a photo, and the work starts. */
export function Starters({ onPick }: { onPick: (prompt: Prompt) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Recipe>();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  const pick = (recipe: Recipe) => {
    setError(undefined);
    if (!recipe.needsPhoto) return onPick({ text: recipe.prompt, attachments: [] });
    setChosen(recipe);
    input.current?.click();
  };

  const start = async (file?: File) => {
    if (!file || !chosen) return;
    setUploading(true);
    try {
      const photo = await upload(file);
      onPick({ text: chosen.prompt, attachments: [photo] });
    } catch (problem) {
      setError((problem as Error).message);
      setUploading(false);
    }
  };

  return (
    <section className="starters">
      <h1>What would you like to make?</h1>
      <p>Pick one to start, or describe it in your own words below.</p>
      <div className="cards">
        {recipes.map((recipe) => (
          <button key={recipe.id} className="card" disabled={uploading} onClick={() => pick(recipe)}>
            <span className="icon" aria-hidden>
              {recipe.icon}
            </span>
            <strong>{recipe.title}</strong>
            <span>{uploading && recipe === chosen ? "Uploading your photo…" : recipe.hint}</span>
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Photo for the chosen starter"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          void start(event.target.files?.[0]);
          event.target.value = ""; // lets the same file be picked again
        }}
      />
    </section>
  );
}
