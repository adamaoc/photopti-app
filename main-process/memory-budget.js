// Room for eight 12-megapixel photos or two 48-megapixel HEICs at once. Without
// a limit, a batch of large HEICs needs several gigabytes.
const MEMORY_BUDGET = 1_300_000_000;

/**
 * Limits how much memory the photos in progress use together. Work waits its
 * turn, first come first served. A photo larger than the whole budget runs alone.
 */
function createMemoryBudget(limit = MEMORY_BUDGET) {
  const waiting = [];
  let used = 0;

  function startWaiting() {
    while (waiting.length > 0 && (used === 0 || used + waiting[0].bytes <= limit)) {
      const { bytes, start } = waiting.shift();
      used += bytes;
      start();
    }
  }

  return {
    async run(bytes, work) {
      await new Promise((start) => {
        waiting.push({ bytes, start });
        startWaiting();
      });
      try {
        return await work();
      } finally {
        used -= bytes;
        startWaiting();
      }
    },
  };
}

module.exports = {
  createMemoryBudget,
  // Thumbnails and batches share one budget.
  photoMemory: createMemoryBudget(),
};
