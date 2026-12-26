import { useState } from "react";

export function AccessCode({ onSubmit }: { onSubmit: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  return (
    <form
      className="gate"
      onSubmit={(event) => {
        event.preventDefault();
        setError(undefined);
        onSubmit(code.trim()).catch((problem: Error & { status?: number }) =>
          setError(problem.status === 401 ? "That code didn't work. Check it and try again." : problem.message),
        );
      }}
    >
      <h1>Enter your access code</h1>
      <p>Each picture costs a little to make, so this app is open to invited people only.</p>
      <label htmlFor="code">Access code</label>
      <input id="code" value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" required autoFocus />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary">Continue</button>
    </form>
  );
}
