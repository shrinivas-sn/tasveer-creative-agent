import { useState } from "react";

export function AccessCode({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [code, setCode] = useState("");
  return (
    <form
      className="gate"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(code.trim());
      }}
    >
      <h1>Enter your access code</h1>
      <p>Each picture costs a little to make, so this app is open to invited people only.</p>
      <label htmlFor="code">Access code</label>
      <input id="code" value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" required autoFocus />
      <button className="primary">Continue</button>
    </form>
  );
}
