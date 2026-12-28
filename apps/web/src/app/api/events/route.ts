import { NextResponse } from "next/server";
import { cameFrom, checkEvent, eventId } from "@/chronology/rules";
import { addEvent } from "@/chronology/store";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";

/** Adds an event to the signed-in person's chronology, from the line on /me or the full form. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);

  const form = await request.formData();
  const page = cameFrom(form.get("from"));
  const back = (query: string) =>
    NextResponse.redirect(
      new URL(`${page}?${query}#${page === "/me" ? "new" : "add"}`, origin),
      303,
    );
  const checked = checkEvent({
    day: form.get("day"),
    title: form.get("title"),
    body: form.get("body"),
    onlyMe: form.get("only_me"),
    level: form.get("level"),
  });
  if ("problem" in checked) return back(`problem=${checked.problem}`);
  const result = await addEvent(
    user.id,
    checked,
    eventId(form.get("continues")),
    form.get("step") != null,
  );
  if (result === "no-space") return back("problem=event-space");
  if (result === "full") return back("problem=event-full");
  return back("added=1");
}
