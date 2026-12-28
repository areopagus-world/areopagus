import { NextResponse } from "next/server";
import { eventId } from "@/chronology/rules";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { removeIntent } from "@/intents/store";

/**
 * Removes one of the person's own intents for good, open or closed. An intent cannot be
 * rewritten, but what a person published stays theirs to take down.
 */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const id = eventId((await request.formData()).get("id"));
  if (id) await removeIntent(user.id, id);
  return NextResponse.redirect(new URL("/me?intent=removed#intent", origin), 303);
}
