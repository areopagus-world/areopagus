import { NextResponse } from "next/server";
import { checkFollowAction, followBack } from "@/follows/rules";
import { follow, removeFollower, unfollow } from "@/follows/store";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkHandle } from "@/spaces/rules";
import { findSpaceByUser } from "@/spaces/store";

/** Follows a capsule, stops following it, or removes a capsule from those that follow one's own. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  // Following goes from capsule to capsule: a person without one makes theirs first.
  if (!(await findSpaceByUser(user.id))) return NextResponse.redirect(new URL("/me", origin), 303);

  const form = await request.formData();
  const checked = checkHandle(form.get("handle"));
  const action = checkFollowAction(form.get("action"));
  if ("problem" in checked || !action) {
    return NextResponse.redirect(new URL("/me/circle", origin), 303);
  }
  if (action === "follow") await follow(user.id, checked.handle);
  else if (action === "unfollow") await unfollow(user.id, checked.handle);
  else await removeFollower(user.id, checked.handle);
  return NextResponse.redirect(new URL(followBack(form.get("from"), checked.handle), origin), 303);
}
