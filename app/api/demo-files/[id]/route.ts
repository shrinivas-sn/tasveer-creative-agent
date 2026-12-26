import { demoStore } from "@/lib/demo-fal";
import { DEMO, failure } from "@/lib/server";

type Context = { params: Promise<{ id: string }> };

/** Demo mode only: keeps uploads in memory in place of fal's storage. */
export async function PUT(request: Request, { params }: Context) {
  if (!DEMO) return failure("Not found", 404);
  demoStore.files.set((await params).id, await request.blob());
  return new Response(null, { status: 200 });
}

export async function GET(_request: Request, { params }: Context) {
  const file = DEMO ? demoStore.files.get((await params).id) : undefined;
  return file ? new Response(file) : failure("Not found", 404);
}
