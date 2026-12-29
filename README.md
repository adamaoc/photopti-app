# Photopti

Photopti is a local-first desktop app for photographers, designers, and web teams who need to resize and compress batches of images without uploading them to a service. It also creates a precisely cropped cover image alongside the batch output.

## Download for Mac

[**Download the latest release**](https://github.com/adamaoc/photopti-app/releases/latest) and pick the `.dmg` file. It needs a Mac with an Apple chip (M1 or newer) and macOS 13 or later.

Open the `.dmg` and drag Photopti into Applications. Photopti is not registered with Apple, so macOS blocks it the first time:

1. Open Photopti and close the warning.
2. Open **System Settings**, then **Privacy & Security**, and scroll down to the message about Photopti.
3. Click **Open Anyway** and confirm.

After that it opens normally. Only do this for a copy you downloaded from this repository. Each release lists checksums if you want to check the file first.

There is no ready-made download for Intel Macs, Windows, or Linux yet. On those, [run it from source](#develop-locally).

## Screenshots

### Review a large gallery

Imported images appear as a scrollable thumbnail grid. The sidebar holds the batch settings, the saved cover, and details of the selected image. When files come from more than one folder, Photopti prompts you to choose a shared output location.

![Photopti gallery of 26 images with batch settings and a saved cover image](assets/demo/Photo-Opti-demo-004.jpg)

### Start with drag and drop

Drop files or a folder into the workspace, or click to browse. The batch settings on the right cover size, quality, format, metadata, file names, and the output folder.

![Photopti empty state with drag-and-drop zone and batch settings](assets/demo/Photo-Opti-demo-002.jpg)

### Inspect a selected image

Click any thumbnail to see its metadata in the sidebar: filename, dimensions, file size, format, and source location. From there you can set it as the cover. If it already is the cover, the panel says so.

![Photopti showing the details of a selected image below the saved cover](assets/demo/Photo-Opti-demo-001.jpg)

### Crop a dedicated cover image

Click the star on a thumbnail (or **Set as cover** in the sidebar) to open the crop workspace. Adjust aspect ratio, orientation, crop size, and output dimensions on a live preview; new covers start at 16:9, 1600 × 900. Click **Save cover** (or press Enter) to keep the crop, or **Cancel** to put back the previous one. The saved cover is shown in the sidebar with a preview of the crop, and it is created when you process the batch.

![Photopti cover crop editor with aspect controls and live crop overlay](assets/demo/Photo-Opti-demo-003.jpg)

## What it does

- Select image files or recursively discover images in a folder.
- Resize by a target width or percentage and choose JPEG quality.
- Optionally rename output files with a numbered sequence.
- Add several folders and files at once, by drag and drop anywhere in the window or with the Add images / Add folder buttons.
- Write JPEG, WebP, or AVIF output. Smaller images are not upscaled unless you ask for it, and transparent areas in JPEG output are filled with a background colour you choose.
- Keep or strip metadata (EXIF, copyright, colour profile).
- Review thumbnails, remove items, and designate one image as a cover. Large folders load in pages, so every image stays reachable.
- Crop a cover to 16:9, 1:1, 4:3, or a free aspect ratio in landscape or portrait orientation, with the mouse or the keyboard.
- See how much space a batch saved, open the output folder, review file-level failures, and process again with different settings.
- Cancel a running batch. Batch settings are remembered between sessions.

Photopti accepts PNG, JPEG, WebP, GIF, TIFF, BMP, AVIF, HEIC, and HEIF input. Photos are rotated upright using their EXIF orientation. Animated inputs are not preserved as animations.

All processing happens on the local computer. Source files are never modified. By default, results are written to an `Opti/` directory inside the selected folder (or the folder that holds the selected files); the output directory name can be changed, and images already inside it are never picked up again. When images come from unrelated folders, the app asks for an output location. Existing output names are preserved and new files receive a numeric suffix instead of being overwritten. Hidden files, such as macOS `._` sidecar files, are skipped.

## Develop locally

Prerequisites:

- Node.js 22.12 or newer (22 or 24 LTS) and npm
- Git
- Platform build tools if a native dependency cannot use a prebuilt binary

From a fresh clone:

```bash
git clone https://github.com/adamaoc/photopti-app.git
cd photopti-app
npm ci
npm start
```

There is no hot reload. Reload renderer-only changes from Electron, and restart the process for main-process or preload changes.

Run the complete automated check:

```bash
npm run check
```

This runs a syntax check, ESLint, and the Node test suite. The tests cover discovery, dialogs, IPC and window hardening, thumbnails, orientation, output formats, batch processing, cancellation, error summaries, gallery behavior, crop geometry, and generated cover dimensions.

End-to-end tests drive the real Electron app with Playwright:

```bash
npm run test:e2e                  # macOS / Windows, or Linux with a display
xvfb-run -a npm run test:e2e      # headless Linux
```

Set `PHOTOPTI_SCREENSHOT_DIR=/some/folder` to save a screenshot of each step. Set `PHOTOPTI_DEVTOOLS=1` with `npm start` to open DevTools in development.

## Build packages

Build on the target operating system when possible:

```bash
npm run dist:mac
npm run dist:win
npm run dist:linux
```

`npm run dist` requests all configured targets and is intended for a properly provisioned release environment. Artifacts are written to `dist/`, which is ignored by Git. Cross-platform packaging can require additional host tools and does not replace testing on the target platform.

The macOS build is signed locally (ad hoc), without an Apple account, because `build.mac.identity` in `package.json` is `"-"`. To sign with a Developer ID certificate instead, remove that line.

Signing credentials must be supplied through the environment and must never be committed. The macOS notarization hook accepts either `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID`, or the App Store Connect API variables `APPLE_API_KEY`, `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`. See [the release checklist](docs/RELEASE_CHECKLIST.md) for the full process.

## Project structure

```text
main.js                 Electron lifecycle entry point
main-process/           Windows, IPC, discovery, thumbnails, and processing
preload.js              Restricted renderer-to-main bridge
renderer/               HTML, CSS, UI behavior, and crop geometry
assets/                 Application logo, platform icons, and demo screenshots
build/                  Packaging entitlements and notarization hook
scripts/                Repository checks
test/                   Node test suite
e2e/                    Playwright tests that drive the Electron app
docs/                   Maintainer documentation
```

## Status and limitations

Only the Mac build for Apple chips has been released and tested as a package. Folder discovery is capped at 10,000 files and 12 directory levels (the app tells you when it stops early). Output from nested folders is written to a single flat output folder. Animation is not preserved, and HEIC metadata is not carried over. On Windows and Linux, HEIC photos are decoded more slowly and without their colour profile, so iPhone photos can look slightly dull. Automated tests do not replace hands-on testing of packaged builds or every source codec on macOS, Windows, and Linux.

## Other versions

[Rust-Photopti](https://github.com/adamaoc/rust-photopti) is an experiment: the same features for the Mac, rebuilt in Rust with a new design. You build it yourself.

[People Keep Rewriting Apps in Rust, So I Tried It](https://adamaoc.com/field-notes/rebuilt-photopti-in-rust) tells how that went. Its timings are from before the speed update that is in Photopti 1.0.0.

## Contributing and support

Read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a change. Use the issue templates to [report a bug](https://github.com/adamaoc/photopti-app/issues/new/choose) or request a feature. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

Photopti is available under the [MIT License](LICENSE). It is built with [Electron](https://www.electronjs.org/), [Sharp](https://sharp.pixelplumbing.com/), and [heic-decode](https://github.com/catdad-experiments/heic-decode). The Photopti name, logo, and icon assets are maintained as project-owned assets and are not granted for unrelated branding by the MIT license covering the source code.
