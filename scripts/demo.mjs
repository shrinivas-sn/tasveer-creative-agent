// `npm run demo`: starts the app with DEMO=1. A script, because Windows and Mac set variables differently.
import { spawn } from "node:child_process";

const next = "node_modules/next/dist/bin/next";
spawn(process.execPath, [next, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, DEMO: "1" },
}).on("exit", (code) => process.exit(code ?? 0));
