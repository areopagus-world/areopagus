import { NextResponse } from "next/server";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { removePortrait } from "@/spaces/portrait-store";

/** Takes the portrait off the person's capsule. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  await removePortrait(user.id);
  return NextResponse.redirect(new URL("/me?portrait=removed#portrait", origin), 303);
}
