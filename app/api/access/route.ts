import { refuse } from "@/lib/server";

/** Asked when the app opens, so a visitor meets the access code before doing any work. */
export async function GET(request: Request) {
  return refuse(request) ?? Response.json({ ok: true });
}
