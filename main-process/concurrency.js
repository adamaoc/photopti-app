const os = require("os");

/** One core is left free for the window. */
function getUsableCores(cores = os.availableParallelism()) {
  return Math.max(1, cores - 1);
}

/** How many photos to work on at once. More than eight gains little. */
function getDefaultConcurrency(cores) {
  return Math.min(8, getUsableCores(cores));
}

/**
 * Runs `worker` over `items` with at most `limit` calls in flight. Results keep
 * input order. When `shouldStop` returns true no further items are started; the
 * results of items that never started are left as `undefined`.
 */
async function mapWithConcurrency(items, limit, worker, { shouldStop } = {}) {
  const results = new Array(items.length);
  let nextIndex = 0;
  let started = 0;

  async function runLane() {
    while (nextIndex < items.length) {
      if (shouldStop && shouldStop()) return;
      const index = nextIndex++;
      started++;
      results[index] = await worker(items[index], index);
    }
  }

  const lanes = Array.from(
    { length: Math.max(1, Math.min(limit, items.length)) },
    runLane
  );
  await Promise.all(lanes);
  return { results, started };
}

module.exports = {
  getDefaultConcurrency,
  getUsableCores,
  mapWithConcurrency,
};
