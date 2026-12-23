import { NextResponse } from "next/server";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkUpload, makePortrait, uploadFits } from "@/spaces/portrait";
import { savePortrait } from "@/spaces/portrait-store";

/** Takes the picture from the form on /me and sets it as the portrait of the person's capsule. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const back = (query: string) =>
    NextResponse.redirect(new URL(`/me?${query}#portrait`, origin), 303);

  // The length is checked before the body is read, so an oversized file never fills the memory.
  if (!uploadFits(request.headers.get("content-length"))) return back("problem=portrait-size");
  let file: unknown;
  try {
    file = (await request.formData()).get("portrait");
  } catch {
    return back("problem=portrait-empty");
  }
  const checked = checkUpload(file);
  if ("problem" in checked) return back(`problem=${checked.problem}`);
  const made = await makePortrait(new Uint8Array(await checked.file.arrayBuffer()));
  if ("problem" in made) return back(`problem=${made.problem}`);
  if (!(await savePortrait(user.id, made))) return back("problem=event-space");
  return back("portrait=saved");
}
