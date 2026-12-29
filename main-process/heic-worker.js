// Decodes one HEIC photo with WebAssembly, away from the main process. The
// thread ends afterwards, which is the only way to get WebAssembly memory back.
const fs = require("fs");
const { parentPort, workerData } = require("worker_threads");
const heicDecode = require("heic-decode");

async function decode() {
  const { width, height, data } = await heicDecode({ buffer: fs.readFileSync(workerData) });
  parentPort.postMessage({ width, height, data }, [data.buffer]);
}

// An uncaught error reaches the main process as the worker's "error" event.
decode().catch((error) => {
  setImmediate(() => { throw error; });
});
