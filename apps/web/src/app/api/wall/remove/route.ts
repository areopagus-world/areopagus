import { NextResponse } from "next/server";
import { eventId } from "@/chronology/rules";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkHandle } from "@/spaces/rules";
import { removeNote } from "@/wall/store";

/** Removes a note: its author may, and so may the owner of the wall it is on. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const form = await request.formData();
  const id = eventId(form.get("id"));
  if (id) await removeNote(user.id, id);
  // Back to the wall the form was on; the address is checked, so it cannot lead elsewhere.
  const checked = checkHandle(form.get("handle"));
  const where = "handle" in checked ? `/${checked.handle}#wall` : "/me";
  return NextResponse.redirect(new URL(where, origin), 303);
}
