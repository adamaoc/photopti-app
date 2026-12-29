const { execFile } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { promisify } = require("util");
const { Worker } = require("worker_threads");

const run = promisify(execFile);
const SIPS = "/usr/bin/sips";
const PHOTO_BOXES = new Set(["ftyp", "meta", "mdat", "moov", "idat"]);

/**
 * A HEIC file is a row of boxes that each start with their own length. False
 * when one of the boxes a photo needs runs past the end of the file. Unknown
 * boxes are ignored, because some phones add their own data at the end.
 */
async function isCompleteHeic(filePath) {
  const file = await fs.promises.open(filePath);
  try {
    const { size } = await file.stat();
    const header = Buffer.alloc(16);
    let position = 0;
    while (position + 8 <= size) {
      await file.read(header, 0, 16, position);
      let length = header.readUInt32BE(0);
      if (length === 1) length = Number(header.readBigUInt64BE(8));
      if (length === 0) return true; // The last box may run to the end of the file.
      if (length < 8 || position + length > size) {
        return !PHOTO_BOXES.has(header.toString("latin1", 4, 8));
      }
      position += length;
    }
    return position > 0;
  } finally {
    await file.close();
  }
}

/**
 * Decodes with the HEIC reader built into macOS, which is far quicker than
 * WebAssembly. TIFF keeps the pixels exact, plus the colour profile and rotation.
 */
async function decodeWithMacOS(filePath, maxSide) {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "photopti-heic-"));
  try {
    const output = path.join(dir, "photo.tiff");
    const shrink = maxSide ? ["-Z", String(maxSide)] : [];
    await run(SIPS, ["-s", "format", "tiff", ...shrink, filePath, "--out", output]);
    // sips can fail without an error code. Then there is no file to read.
    return { input: await fs.promises.readFile(output), options: { autoOrient: true } };
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
}

function decodeWithWasm(filePath) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, "heic-worker.js"), { workerData: filePath });
    worker.once("message", ({ width, height, data }) => {
      resolve({
        input: Buffer.from(data.buffer, data.byteOffset, data.byteLength),
        options: { raw: { width, height, channels: 4 } },
      });
    });
    worker.once("error", reject);
    worker.once("exit", () => reject(new Error("The HEIC decoder stopped unexpectedly")));
  });
}

/**
 * Returns what sharp needs to open the photo. `maxSide` lets macOS hand over a
 * smaller picture, and must not be larger than the photo itself.
 */
async function decodeHeic(filePath, { maxSide, platform = process.platform } = {}) {
  if (platform === "darwin") {
    try {
      return await decodeWithMacOS(filePath, maxSide);
    } catch (error) {
      console.warn("[photopti] macOS could not decode, trying WebAssembly:", filePath, error.message);
    }
  }
  return decodeWithWasm(filePath);
}

module.exports = {
  decodeHeic,
  isCompleteHeic,
};
