import { NextResponse } from "next/server";
import { eventId } from "@/chronology/rules";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkCompanionAction } from "@/intents/rules";
import { ownerOfIntent, standNoMore, standWith } from "@/intents/store";
import { findSpaceByUser } from "@/spaces/store";

/** Stands with the intent of another capsule ("I am with you"), or stops standing with it. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  // One capsule stands with another: a person without one makes theirs first.
  if (!(await findSpaceByUser(user.id))) return NextResponse.redirect(new URL("/me", origin), 303);

  const form = await request.formData();
  const id = eventId(form.get("id"));
  const action = checkCompanionAction(form.get("action"));
  const handle = id ? await ownerOfIntent(id) : undefined;
  if (!id || !action || !handle) return NextResponse.redirect(new URL("/me", origin), 303);
  if (action === "join") await standWith(user.id, id);
  else await standNoMore(user.id, id);
  return NextResponse.redirect(new URL(`/${handle}#intent`, origin), 303);
}
