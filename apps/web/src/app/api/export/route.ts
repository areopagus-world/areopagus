import { NextResponse } from "next/server";
import { exportFor } from "@/account/export";
import { exportFileName } from "@/account/rules";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { getT } from "@/i18n/server";
import { findSpaceByUser } from "@/spaces/store";

/** Hands the signed-in person everything the network holds about them, as one JSON file. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", publicOrigin(request)), 303);
  const [{ t }, space] = await Promise.all([getT(), findSpaceByUser(user.id)]);
  const document = await exportFor(user.id, t.me.dataAbout);
  return new NextResponse(`${JSON.stringify(document, null, 2)}\n`, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFileName(space?.handle, new Date())}"`,
      "Cache-Control": "no-store",
    },
  });
}
