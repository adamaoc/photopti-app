const { createPreviewInput, estimateMemory } = require("./image-input");
const { getDefaultConcurrency, mapWithConcurrency } = require("./concurrency");
const { photoMemory } = require("./memory-budget");

const DEFAULT_THUMBNAIL_SIZE = 220;
const MAX_THUMBNAIL_SIZE = 2048; // The cover crop editor asks for this size.

async function createThumbnail(filePath, size = DEFAULT_THUMBNAIL_SIZE) {
  const buffer = await photoMemory.run(await estimateMemory(filePath), async () => {
    const input = await createPreviewInput(filePath, size);
    return input
      .resize(size, size, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: "#1c1e22" })
      .jpeg({ quality: 72 })
      .toBuffer();
  });
  return `data:image/jpeg;base64,${buffer.toString("base64")}`;
}

function normalizeThumbnailSize(size) {
  const number = Number(size);
  if (!Number.isInteger(number) || number < 16) return DEFAULT_THUMBNAIL_SIZE;
  return Math.min(number, MAX_THUMBNAIL_SIZE);
}

async function getThumbnails(paths, options = {}) {
  const size = normalizeThumbnailSize(options.size);
  const results = {};

  if (!Array.isArray(paths)) return results;

  await mapWithConcurrency(paths, getDefaultConcurrency(), async (filePath) => {
    try {
      results[filePath] = await createThumbnail(filePath, size);
    } catch (error) {
      results[filePath] = null;
    }
  });

  return results;
}

module.exports = {
  createThumbnail,
  getThumbnails,
};
