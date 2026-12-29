const fs = require("fs");
const path = require("path");
const { HEIC_FORMATS } = require("./constants");
const { decodeHeic, isCompleteHeic } = require("./heic");
const { sharp } = require("./sharp");

function isHeicPath(filePath) {
  return HEIC_FORMATS.has(path.extname(filePath).toLowerCase());
}

/**
 * Creates a sharp pipeline whose pixels are already upright: EXIF orientation
 * is applied on input so resize, extract, and output all see the image the way
 * a viewer (and the crop preview) shows it.
 *
 * sharp cannot decode HEIC/HEIF, so its pixels are handed over uncompressed.
 * That way it is compressed only once, at the requested quality.
 */
async function createImageInput(filePath) {
  if (!isHeicPath(filePath)) {
    return sharp(filePath, { autoOrient: true, failOn: "warning" });
  }

  // macOS fills the missing part of a cut-short photo with grey and reports success.
  if (!(await isCompleteHeic(filePath))) {
    throw new Error("The image file is damaged or incomplete");
  }
  const { input, options } = await decodeHeic(filePath);
  return sharp(input, options);
}

/** Like `createImageInput`, but quicker, and shows what it can of damaged files. */
async function createPreviewInput(filePath, size) {
  if (!isHeicPath(filePath)) {
    return sharp(filePath, { autoOrient: true, failOn: "none" });
  }

  const { width, height } = await readImageMetadata(filePath);
  // Twice the size, so sharp still does the final, sharper shrink.
  const maxSide = Math.min(size * 2, Math.max(width, height));
  const { input, options } = await decodeHeic(filePath, { maxSide });
  return sharp(input, { ...options, failOn: "none" });
}

/**
 * Reads upright dimensions and format without decoding pixels.
 */
async function readImageMetadata(filePath) {
  const metadata = await sharp(filePath, { failOn: "none" }).metadata();
  const oriented = metadata.autoOrient || metadata;
  return {
    width: oriented.width ?? null,
    height: oriented.height ?? null,
    format: metadata.format || null,
  };
}

/** A rough, slightly high guess at the bytes needed to work on a photo. */
async function estimateMemory(filePath) {
  try {
    const [{ size }, { width, height, format }] = await Promise.all([
      fs.promises.stat(filePath),
      readImageMetadata(filePath),
    ]);
    // Most formats stream through in strips. HEIC and AVIF are decoded whole,
    // and WebAssembly keeps several copies of the picture.
    let bytesPerPixel = 3;
    if (format === "heif") {
      bytesPerPixel = isHeicPath(filePath) && process.platform !== "darwin" ? 20 : 8;
    }
    return size + width * height * bytesPerPixel;
  } catch (error) {
    return 0; // Processing it will report what is wrong.
  }
}

module.exports = {
  createImageInput,
  createPreviewInput,
  estimateMemory,
  isHeicPath,
  readImageMetadata,
};
