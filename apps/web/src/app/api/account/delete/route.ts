import { NextResponse } from "next/server";
import { eraseAccount } from "@/account/erase";
import { confirmsDeletion } from "@/account/rules";
import { authEnabled, publicOrigin, sameOrigin, SESSION_COOKIE } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { findSpaceByUser } from "@/spaces/store";

/** Deletes the signed-in person's account for good, once they typed the address of their capsule. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const form = await request.formData().catch(() => new FormData());
  const space = await findSpaceByUser(user.id);
  if (!confirmsDeletion(form.get("confirm"), { handle: space?.handle, email: user.email })) {
    return NextResponse.redirect(new URL("/me?problem=confirm#delete", origin), 303);
  }
  await eraseAccount(user.id);
  const response = NextResponse.redirect(new URL("/login?deleted=1", origin), 303);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
