import sharp from "sharp";

// Article cover images must be landscape 16:9 (e.g. 1280 x 720), otherwise the
// blog cards and the article page crop them. A little tolerance is allowed.
export const COVER_RATIO = 16 / 9;
export const COVER_RATIO_TOLERANCE = 0.08;
export const COVER_MIN_WIDTH = 640;
export const COVER_SIZE_HINT = "Recommended size 1280 x 720 px (16:9 landscape).";

// Returns an error message, or null when the file is fine (or cannot be read
// here - the normal upload checks still apply to it).
export async function checkCoverImageShape(file) {
  let meta;
  try {
    meta = await sharp(Buffer.from(await file.arrayBuffer())).metadata();
  } catch {
    return null;
  }
  const { width, height } = meta;
  if (!width || !height) return null;
  const ratio = width / height;
  if (Math.abs(ratio - COVER_RATIO) / COVER_RATIO > COVER_RATIO_TOLERANCE) {
    return `The featured image is ${width} x ${height} px. It must be a landscape 16:9 image. ${COVER_SIZE_HINT}`;
  }
  if (width < COVER_MIN_WIDTH) {
    return `The featured image is only ${width} px wide - use at least ${COVER_MIN_WIDTH} px. ${COVER_SIZE_HINT}`;
  }
  return null;
}
