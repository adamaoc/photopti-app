const assert = require("assert");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const test = require("node:test");
const { withTempDir } = require("./helpers");
const { getImageInfo } = require("../main-process/image-info");
const { createThumbnail } = require("../main-process/thumbnails");
const { processImages } = require("../main-process/image-processor");
const { decodeHeic, isCompleteHeic } = require("../main-process/heic");

// 64x32 HEIC: left half red, right half blue.
const fixture = path.join(__dirname, "fixtures", "sample.heic");

test("reads HEIC dimensions without decoding pixels", async () => {
  const info = await getImageInfo(fixture);
  assert.equal(info.width, 64);
  assert.equal(info.height, 32);
  assert.equal(info.format, "HEIF");
});

test("creates HEIC thumbnails", async () => {
  const dataUrl = await createThumbnail(fixture, 32);
  const metadata = await sharp(Buffer.from(dataUrl.split(",")[1], "base64")).metadata();
  assert.deepEqual([metadata.width, metadata.height], [32, 16]);
});

test("converts HEIC to the chosen output format with correct colours", async () => {
  await withTempDir(async (dir) => {
    const source = path.join(dir, "phone.heic");
    fs.copyFileSync(fixture, source);

    const summary = await processImages({ paths: [source], options: { width: 32, quality: 90 } });

    assert.equal(summary.processed, 1);
    const output = path.join(dir, "Opti", "phone.jpg");
    const { data, info } = await sharp(output).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [32, 16]);
    const pixel = (x, y) => [...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)];
    const [r1, , b1] = pixel(4, 8);
    const [r2, , b2] = pixel(28, 8);
    assert.ok(r1 > 150 && b1 < 90, `left should be red, got ${pixel(4, 8)}`);
    assert.ok(b2 > 150 && r2 < 90, `right should be blue, got ${pixel(28, 8)}`);
  });
});

// Upright 32x64 with Display P3 colours, stored sideways: top half red, bottom half blue.
const rotated = path.join(__dirname, "fixtures", "rotated-p3.heic");

test("keeps a rotated HEIC upright in sizes, thumbnails, and results", async (t) => {
  // On a Mac this also fails when the built-in decoder was not the one used.
  const warn = t.mock.method(console, "warn");
  const info = await getImageInfo(rotated);
  assert.deepEqual([info.width, info.height], [32, 64]);

  const thumbnail = Buffer.from((await createThumbnail(rotated, 32)).split(",")[1], "base64");
  const { width, height } = await sharp(thumbnail).metadata();
  assert.deepEqual([width, height], [16, 32]);

  await withTempDir(async (dir) => {
    const source = path.join(dir, "phone.heic");
    fs.copyFileSync(rotated, source);
    const summary = await processImages({ paths: [source], options: { width: 16, quality: 95 } });
    assert.equal(summary.processed, 1);

    const { data, info: output } = await sharp(path.join(dir, "Opti", "phone.jpg"))
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.deepEqual([output.width, output.height], [16, 32]);
    const pixel = (x, y) => [...data.subarray((y * 16 + x) * 3, (y * 16 + x) * 3 + 3)];
    const [top, bottom] = [pixel(8, 6), pixel(8, 26)];
    assert.ok(top[0] > 150 && top[2] < 90, `top should be red, got ${top}`);
    assert.ok(bottom[2] > 150 && bottom[0] < 90, `bottom should be blue, got ${bottom}`);
    // The WebAssembly decoder drops the colour profile, so only macOS gets these exact.
    if (process.platform === "darwin") {
      [200, 60, 50].forEach((value, i) => assert.ok(Math.abs(top[i] - value) < 12, `got ${top}`));
    }
  });
  assert.equal(warn.mock.callCount(), 0);
});

test("falls back to WebAssembly when macOS cannot decode a photo", async (t) => {
  if (process.platform === "darwin") return t.skip("needs a machine without sips");
  const warn = t.mock.method(console, "warn", () => {});
  const { options } = await decodeHeic(fixture, { platform: "darwin" });
  assert.deepEqual(options.raw, { width: 64, height: 32, channels: 4 });
  assert.equal(warn.mock.callCount(), 1);
});

test("rejects a HEIC that was cut short, but not one with extra data at the end", async () => {
  await withTempDir(async (dir) => {
    const whole = fs.readFileSync(rotated);
    const write = (name, bytes) => {
      fs.writeFileSync(path.join(dir, name), bytes);
      return path.join(dir, name);
    };
    const cut = write("cut.heic", whole.subarray(0, whole.length - 40));
    const extra = write("extra.heic", Buffer.concat([whole, Buffer.from("made by a phone")]));
    assert.equal(await isCompleteHeic(rotated), true);
    assert.equal(await isCompleteHeic(cut), false);
    assert.equal(await isCompleteHeic(extra), true);

    const summary = await processImages({ paths: [cut, extra], options: { width: 16 } });
    assert.equal(summary.processed, 1);
    assert.match(summary.failures[0].message, /damaged or incomplete/);
  });
});
