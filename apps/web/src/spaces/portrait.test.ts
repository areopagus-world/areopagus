import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  checkUpload,
  makePortrait,
  PORTRAIT_SIDE,
  PORTRAIT_STORED_MAX,
  PORTRAIT_UPLOAD_MAX,
  uploadFits,
} from "./portrait";

/** A photo as a phone would send it: wide, lying on its side, with hidden data inside. */
async function phonePhoto(): Promise<Buffer> {
  return sharp({
    create: { width: 1600, height: 900, channels: 3, background: { r: 200, g: 90, b: 40 } },
  })
    .withExif({ IFD0: { Copyright: "hidden-owner", ImageDescription: "taken at home" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
}

describe("makePortrait", () => {
  it("makes a small square WebP out of a phone photo", async () => {
    const made = await makePortrait(await phonePhoto());
    if ("problem" in made) throw new Error(made.problem);
    const meta = await sharp(made.image).metadata();
    expect(meta.format).toBe("webp");
    expect([meta.width, meta.height]).toEqual([PORTRAIT_SIDE, PORTRAIT_SIDE]);
    expect([made.width, made.height]).toEqual([PORTRAIT_SIDE, PORTRAIT_SIDE]);
    expect(made.image.length).toBeLessThanOrEqual(PORTRAIT_STORED_MAX);
  });

  it("keeps none of the hidden data of the file", async () => {
    const photo = await phonePhoto();
    expect(photo.includes("hidden-owner")).toBe(true);
    const made = await makePortrait(photo);
    if ("problem" in made) throw new Error(made.problem);
    const meta = await sharp(made.image).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
    expect(made.image.includes("hidden-owner")).toBe(false);
    expect(made.image.includes("taken at home")).toBe(false);
  });

  it("takes PNG and WebP as well", async () => {
    const flat = sharp({ create: { width: 300, height: 700, channels: 3, background: "#0d2233" } });
    for (const bytes of [
      await flat.clone().png().toBuffer(),
      await flat.clone().webp().toBuffer(),
    ]) {
      expect("image" in (await makePortrait(bytes))).toBe(true);
    }
  });

  it("stays under the stored size even for a picture that compresses badly", async () => {
    const side = 1024;
    const noise = Buffer.alloc(side * side * 3);
    let seed = 7;
    for (let at = 0; at < noise.length; at++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      noise[at] = seed & 0xff;
    }
    const noisy = await sharp(noise, { raw: { width: side, height: side, channels: 3 } })
      .png()
      .toBuffer();
    const made = await makePortrait(noisy);
    if ("problem" in made) throw new Error(made.problem);
    expect(made.image.length).toBeLessThanOrEqual(PORTRAIT_STORED_MAX);
  });

  it("refuses what is not a JPEG, PNG or WebP picture", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
    );
    const gif = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#fff" } })
      .gif()
      .toBuffer();
    for (const bytes of [
      svg,
      gif,
      Buffer.from("<html><script>alert(1)</script></html>"),
      Buffer.from("not a picture at all"),
      Buffer.alloc(0),
      (await phonePhoto()).subarray(0, 200),
    ]) {
      expect(await makePortrait(bytes)).toEqual({ problem: "portrait-type" });
    }
  });
});

describe("checkUpload", () => {
  it("takes a file of a sensible size", () => {
    const file = new Blob([new Uint8Array(1000)]);
    expect(checkUpload(file)).toEqual({ file });
  });

  it("refuses no file, an empty one and one that is too large", () => {
    expect(checkUpload(null)).toEqual({ problem: "portrait-empty" });
    expect(checkUpload("portrait.jpg")).toEqual({ problem: "portrait-empty" });
    expect(checkUpload(new Blob([]))).toEqual({ problem: "portrait-empty" });
    const large = new Blob([new Uint8Array(PORTRAIT_UPLOAD_MAX + 1)]);
    expect(checkUpload(large)).toEqual({ problem: "portrait-size" });
  });
});

describe("uploadFits", () => {
  it("lets through a request that says how long it is and fits", () => {
    expect(uploadFits("1234")).toBe(true);
    expect(uploadFits(String(PORTRAIT_UPLOAD_MAX))).toBe(true);
  });

  it("stops a request with no length, a wrong one or one that is too long", () => {
    for (const bad of [null, "", "abc", "-5", "1e9", String(PORTRAIT_UPLOAD_MAX * 2)]) {
      expect(uploadFits(bad)).toBe(false);
    }
  });
});
