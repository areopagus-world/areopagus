import { NextResponse } from "next/server";
import { tie } from "@/follows/rules";
import { followsBetween } from "@/follows/store";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkHandle } from "@/spaces/rules";
import { findSpaceByHandle, findSpaceByUser } from "@/spaces/store";
import { checkNote, mayWrite } from "@/wall/rules";
import { addNote } from "@/wall/store";

/** Leaves a note on the wall of a capsule, if its owner's setting lets this person write there. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const mine = await findSpaceByUser(user.id);
  if (!mine) return NextResponse.redirect(new URL("/me", origin), 303);

  const form = await request.formData();
  const checked = checkHandle(form.get("handle"));
  const wall = "handle" in checked ? await findSpaceByHandle(checked.handle) : undefined;
  if (!wall) return NextResponse.redirect(new URL("/me", origin), 303);
  const back = (query: string) =>
    NextResponse.redirect(new URL(`/${wall.handle}${query}#wall`, origin), 303);

  const own = mine.handle === wall.handle;
  const bond = own
    ? undefined
    : await followsBetween(user.id, wall.handle).then((b) => tie(b.iFollow, b.followsMe));
  if (!mayWrite({ setting: wall.wall, own, hasCapsule: true, tie: bond })) {
    return back("?problem=note-closed");
  }
  const body = checkNote(form.get("body"));
  if (!body) return back("?problem=note-empty");
  if ((await addNote(user.id, wall.handle, body)) === "limit") return back("?problem=note-limit");
  return back("");
}
