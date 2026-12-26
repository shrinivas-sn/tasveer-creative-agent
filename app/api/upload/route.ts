import { DEMO, failure, refuse } from "@/lib/server";

const LIMITS: Record<string, number> = {
  "image/jpeg": 15,
  "image/png": 15,
  "image/webp": 15,
  "video/mp4": 80,
  "video/quicktime": 80,
  "video/webm": 80,
};

/**
 * Gives the browser a one-time address to send the file to, straight at fal's storage.
 * The file never passes through this server, which matters because hosts such as Vercel
 * refuse request bodies over 4.5 MB. This is the same call the SDK's storage.upload makes.
 */
export async function POST(request: Request) {
  const refused = refuse(request);
  if (refused) return refused;

  const { name, type, size } = await request.json();
  const limit = LIMITS[type];
  if (!limit) return failure("Use a JPG, PNG or WebP photo, or an MP4, MOV or WebM video.", 415);
  if (!(size > 0 && size <= limit * 1024 * 1024)) return failure(`That file is over ${limit} MB.`, 413);

  if (DEMO) {
    const url = `/api/demo-files/${crypto.randomUUID()}`;
    return Response.json({ uploadUrl: url, fileUrl: url });
  }
  const response = await fetch("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3", {
    method: "POST",
    headers: { Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ content_type: type, file_name: String(name).slice(-100) }),
  }).catch((error: Error) => new Response(error.message, { status: 503 })); // fal could not be reached
  if (!response.ok) {
    console.error("Upload could not start", response.status, await response.text());
    return failure("The upload could not start. Try again in a minute.", 502);
  }
  const { upload_url, file_url } = await response.json();
  return Response.json({ uploadUrl: upload_url, fileUrl: file_url });
}
