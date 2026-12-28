import { NextResponse } from "next/server";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkOutcome, OUTCOME_NOTE_MAX } from "@/intents/rules";
import { closeIntent } from "@/intents/store";
import { cleanText } from "@/spaces/rules";

/** Closes the open intent of the person's capsule, as done or as left. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const form = await request.formData();
  const outcome = checkOutcome(form.get("outcome"));
  if (outcome) {
    await closeIntent(user.id, outcome, cleanText(form.get("note"), OUTCOME_NOTE_MAX, true));
  }
  return NextResponse.redirect(
    new URL(outcome ? "/me?intent=closed#intent" : "/me#intent", origin),
    303,
  );
}
