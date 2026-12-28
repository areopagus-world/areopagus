import { NextResponse } from "next/server";
import { authEnabled, publicOrigin, sameOrigin } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { checkUpload, makePortrait, uploadFits } from "@/spaces/portrait";
import { savePortrait } from "@/spaces/portrait-store";
import { checkHandle, cleanText, parseSkills, TAGLINE_MAX } from "@/spaces/rules";
import { findPlace, placeLabel } from "@/places/store";
import { saveSpace } from "@/spaces/store";
import { checkTheme } from "@/spaces/themes";
import { checkWall } from "@/wall/rules";

/** Saves the signed-in person's space from the form on /me. */
export async function POST(request: Request) {
  if (!authEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const origin = publicOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);

  const back = (problem: string) =>
    NextResponse.redirect(new URL(`/me?problem=${problem}`, origin), 303);
  // The form that makes a capsule may carry a portrait: its length is checked before it is read.
  const withFile = (request.headers.get("content-type") ?? "").startsWith("multipart/form-data");
  if (withFile && !uploadFits(request.headers.get("content-length"))) return back("portrait-size");
  const form = await request.formData();
  const checked = checkHandle(form.get("handle"));
  if ("problem" in checked) return back(checked.problem);
  const name = cleanText(form.get("name"), 80);
  if (!name) return back("name");

  // A place picked from the list ties the space to a settlement; anything else stays plain text.
  const pickedId = form.get("place_id");
  const picked = typeof pickedId === "string" && pickedId ? await findPlace(pickedId) : undefined;

  const result = await saveSpace(user.id, {
    handle: checked.handle,
    name,
    tagline: cleanText(form.get("tagline"), TAGLINE_MAX),
    theme: checkTheme(form.get("theme")),
    wall: checkWall(form.get("wall")),
    about: cleanText(form.get("about"), 1000, true),
    place: picked ? placeLabel(picked) : cleanText(form.get("place"), 80),
    placeId: picked?.id ?? null,
    skills: parseSkills(form.get("skills")),
  });
  if (result === "taken") return back("taken");

  // A portrait sent with the form is set once the capsule exists. A file that cannot be used
  // does not undo the capsule: the page says what was wrong with the picture.
  const sent = form.get("portrait");
  if (sent instanceof Blob && sent.size > 0) {
    const checked = checkUpload(sent);
    const made =
      "problem" in checked
        ? checked
        : await makePortrait(new Uint8Array(await checked.file.arrayBuffer()));
    if ("problem" in made) {
      return NextResponse.redirect(
        new URL(`/me?saved=1&problem=${made.problem}#portrait`, origin),
        303,
      );
    }
    await savePortrait(user.id, made);
  }
  return NextResponse.redirect(new URL("/me?saved=1", origin), 303);
}
