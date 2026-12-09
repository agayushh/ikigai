import { Worker } from 'node:worker_threads';

const WORKER_URL = new URL('./sandbox-worker.js', import.meta.url);

/** Run a job in a disposable worker; kill it if it exceeds `timeoutMs`. */
export function runInSandbox(job, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const worker = new Worker(WORKER_URL, {
      workerData: job,
      resourceLimits: { maxOldGenerationSizeMb: 128 },
    });
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ compileError: `Timed out after ${timeoutMs}ms — infinite loop or a promise that never settles?` });
    }, timeoutMs);
    worker.once('message', (msg) => { clearTimeout(timer); worker.terminate(); resolve(msg); });
    worker.once('error', (err) => { clearTimeout(timer); resolve({ compileError: `${err.name}: ${err.message}` }); });
  });
}
