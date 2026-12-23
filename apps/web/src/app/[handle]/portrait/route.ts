import { NextResponse } from "next/server";
import { checkHandle } from "@/spaces/rules";
import { findPortrait } from "@/spaces/portrait-store";

export const dynamic = "force-dynamic";

/**
 * The portrait of a capsule: areopagus.world/<handle>/portrait. The bytes are a picture the app
 * wrote itself, and the answer says so strictly: an image, not to be guessed as anything else,
 * with nothing allowed to run. A page asks for it with the version in the address (?v=), and then
 * a browser may keep it for a year; without the version it is kept for five minutes.
 */
export async function GET(request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const checked = checkHandle(decodeURIComponent((await params).handle));
  const portrait = "handle" in checked ? await findPortrait(checked.handle) : undefined;
  if (!portrait) return new NextResponse(null, { status: 404 });
  const asked = new URL(request.url).searchParams.get("v");
  return new NextResponse(new Uint8Array(portrait.image), {
    headers: {
      "Content-Type": portrait.mime,
      "Content-Length": String(portrait.image.length),
      "Cache-Control":
        asked === portrait.version ? "public, max-age=31536000, immutable" : "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  });
}
