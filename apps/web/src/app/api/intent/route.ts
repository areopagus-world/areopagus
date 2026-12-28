import { NextResponse } from "next/server";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkIntent } from "@/intents/rules";
import { writeIntent } from "@/intents/store";

/** Writes the intent of the person's capsule: one line and the day by which. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const back = (query: string) =>
    NextResponse.redirect(new URL(`/me?${query}#intent`, origin), 303);

  const form = await request.formData();
  const checked = checkIntent({ body: form.get("body"), due: form.get("due") });
  if ("problem" in checked) return back(`problem=${checked.problem}`);
  const result = await writeIntent(user.id, checked);
  if (result === "no-space") return back("problem=event-space");
  if (result === "open") return back("problem=intent-open");
  return back("intent=written");
}
