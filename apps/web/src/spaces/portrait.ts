import sharp from "sharp";

// The portrait of a capsule. The file a person sends is never kept and never served: it is decoded,
// cut to a square, made small and written again, so what the site holds is a picture it made
// itself, with no hidden data in it (ADR 0015).

/** The side of the stored square, in pixels. Enough for a sharp picture on a dense screen. */
export const PORTRAIT_SIDE = 512;
/** The largest file a person may send. A phone photo is a few megabytes. */
export const PORTRAIT_UPLOAD_MAX = 8 * 1024 * 1024;
export const PORTRAIT_UPLOAD_MAX_MB = PORTRAIT_UPLOAD_MAX / (1024 * 1024);
/** The largest picture the site will decode: more than any phone takes by default. */
export const PORTRAIT_PIXELS_MAX = 50_000_000;
/** The stored picture stays under this; the database refuses a larger one. */
export const PORTRAIT_STORED_MAX = 256 * 1024;
export const PORTRAIT_MIME = "image/webp";
/** What the file field offers. The check itself reads the file, never its name or declared type. */
export const PORTRAIT_ACCEPT = "image/jpeg,image/png,image/webp";

const FORMATS = new Set(["jpeg", "png", "webp"]);

export type PortraitProblem = "portrait-empty" | "portrait-size" | "portrait-type";

export interface Portrait {
  image: Buffer;
  width: number;
  height: number;
}

/**
 * Whether a request may be read at all: its declared length must be there and must fit one
 * picture plus the wrapping of a form. Checked before the body is read into memory.
 */
export function uploadFits(contentLength: string | null): boolean {
  if (!contentLength || !/^\d+$/.test(contentLength)) return false;
  return Number(contentLength) <= PORTRAIT_UPLOAD_MAX + 64 * 1024;
}

/** The file from the form, or what is wrong with it before anyone looks inside. */
export function checkUpload(file: unknown): { file: Blob } | { problem: PortraitProblem } {
  if (!(file instanceof Blob) || file.size === 0) return { problem: "portrait-empty" };
  if (file.size > PORTRAIT_UPLOAD_MAX) return { problem: "portrait-size" };
  return { file };
}

/**
 * Turns what a person sent into the picture the site keeps: turned upright, cut to a square
 * around what stands out, 512 pixels a side, WebP. Hidden data (place, camera, date, thumbnail)
 * does not survive, because the picture is written anew. Anything that is not a JPEG, PNG or
 * WebP picture, or is too large to decode safely, is refused.
 */
export async function makePortrait(
  bytes: Uint8Array,
): Promise<Portrait | { problem: "portrait-type" }> {
  try {
    const source = sharp(bytes, {
      limitInputPixels: PORTRAIT_PIXELS_MAX,
      failOn: "error",
      animated: false,
    });
    const { format } = await source.metadata();
    if (!format || !FORMATS.has(format)) return { problem: "portrait-type" };
    for (const quality of [82, 70, 55]) {
      const image = await source
        .clone()
        .rotate()
        .resize(PORTRAIT_SIDE, PORTRAIT_SIDE, { fit: "cover", position: sharp.strategy.attention })
        .webp({ quality })
        .toBuffer();
      if (image.length <= PORTRAIT_STORED_MAX) {
        return { image, width: PORTRAIT_SIDE, height: PORTRAIT_SIDE };
      }
    }
    return { problem: "portrait-type" };
  } catch {
    // Not a picture, a broken one, or one too large to decode.
    return { problem: "portrait-type" };
  }
}
