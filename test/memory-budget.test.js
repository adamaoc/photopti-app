const assert = require("assert");
const test = require("node:test");
const { createMemoryBudget } = require("../main-process/memory-budget");

const settle = () => new Promise((resolve) => setImmediate(resolve));

function startJob(budget, bytes) {
  const job = { started: false };
  job.done = budget.run(bytes, () => {
    job.started = true;
    return new Promise((resolve, reject) => Object.assign(job, { resolve, reject }));
  });
  return job;
}

test("makes photos wait, in order, until there is room", async () => {
  const budget = createMemoryBudget(100);
  const first = startJob(budget, 60);
  const large = startJob(budget, 90);
  const small = startJob(budget, 10);
  await settle();
  // The small one would fit, but must not keep the large one waiting for ever.
  assert.deepEqual([first.started, large.started, small.started], [true, false, false]);

  first.resolve("ok");
  assert.equal(await first.done, "ok");
  await settle();
  assert.deepEqual([large.started, small.started], [true, true]);
});

test("runs a photo larger than the budget alone, and frees its share after an error", async () => {
  const budget = createMemoryBudget(100);
  const huge = startJob(budget, 500);
  const next = startJob(budget, 1);
  await settle();
  assert.deepEqual([huge.started, next.started], [true, false]);

  huge.reject(new Error("bad photo"));
  await assert.rejects(huge.done, /bad photo/);
  await settle();
  assert.equal(next.started, true);
});
