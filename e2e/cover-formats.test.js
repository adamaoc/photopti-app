// The crop editor must show photos Chromium cannot open by itself.
/* global coverImageAspectRatio -- renderer global read inside page.evaluate callbacks */
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const sharp = require("sharp");
const test = require("node:test");
const { _electron: electron } = require("playwright-core");

const appRoot = path.resolve(__dirname, "..");

test("shows HEIC and TIFF photos in the cover crop editor", { timeout: 60000 }, async (t) => {
  const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "photopti-e2e-"));
  t.after(() => fs.promises.rm(workDir, { recursive: true, force: true }));
  const album = path.join(workDir, "album");
  await fs.promises.mkdir(album);
  await fs.promises.copyFile(path.join(appRoot, "test/fixtures/sample.heic"), path.join(album, "sample.heic"));
  await sharp({ create: { width: 3000, height: 1000, channels: 3, background: "#6688aa" } })
    .tiff()
    .toFile(path.join(album, "wide.tiff"));

  const app = await electron.launch({
    args: [
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
      `--user-data-dir=${path.join(workDir, "user-data")}`,
      appRoot,
    ],
  });
  t.after(() => app.close());
  const page = await app.firstWindow();
  await app.evaluate(({ dialog }, dir) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });
  }, album);
  await page.click("#dropzoneTrigger");
  await page.click("#selectFolder");

  for (const [name, ratio] of [["sample.heic", 2], ["wide.tiff", 3]]) {
    await page.click(`.thumb[aria-label^="${name}"]`);
    await page.click("#selectedImageCoverAction");
    await page.waitForFunction(() => document.querySelector("#coverCropImage").naturalWidth > 0, null, { timeout: 15000 });
    const shown = await page.evaluate(() => coverImageAspectRatio);
    assert.ok(Math.abs(shown - ratio) < 0.01, `${name}: ${shown}`);
    await page.click("#cancelCoverCrop");
  }
});
