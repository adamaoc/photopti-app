const sharp = require("sharp");
const { getDefaultConcurrency, getUsableCores } = require("./concurrency");

// Every photo is read once, so a cache only costs memory.
sharp.cache(false);
sharp.concurrency(1);

/**
 * Photos are worked on side by side, one thread each. When there are fewer
 * photos than cores, the spare cores help each photo along instead.
 */
function setPhotosAtOnce(count) {
  const lanes = Math.max(1, Math.min(count, getDefaultConcurrency()));
  sharp.concurrency(Math.max(1, Math.floor(getUsableCores() / lanes)));
}

module.exports = { setPhotosAtOnce, sharp };
