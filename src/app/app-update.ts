/** The parts of `ServiceWorkerRegistration` that an update needs. */
interface WorkerRegistration {
  readonly waiting: { postMessage(message: unknown): void } | null;
  readonly installing: Pick<ServiceWorker, "state" | "addEventListener"> | null;
  update(): Promise<unknown>;
}

/** The parts of `navigator.serviceWorker` that an update needs. */
export interface WorkerContainer {
  getRegistration(): Promise<WorkerRegistration | undefined>;
  addEventListener(type: "controllerchange", listener: () => void): void;
}

/** How long a reload waits for a new version before it reloads with the old one. */
const waitMs = 10_000;

/** Resolves when the worker has installed or failed, or after the wait. */
function installed(worker: Pick<ServiceWorker, "state" | "addEventListener">): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, waitMs);
    const check = () => {
      if (worker.state === "installed" || worker.state === "redundant") {
        clearTimeout(timer);
        resolve();
      }
    };
    worker.addEventListener("statechange", check);
    check();
  });
}

/**
 * Loads the newest version of the app, for example after the server asked for an update. A
 * new version waits until the next start, so it must first take over. The changes that wait
 * to sync stay on the device.
 */
export async function loadNewestVersion(
  container: WorkerContainer | undefined,
  reload: () => void,
): Promise<void> {
  const registration = await container?.getRegistration();
  if (container === undefined || registration === undefined) {
    reload();
    return;
  }
  // Without a network, the check fails, and the reload shows the version that the device has.
  await registration.update().catch(() => undefined);
  if (registration.installing !== null) await installed(registration.installing);
  const waiting = registration.waiting;
  if (waiting === null) {
    reload();
    return;
  }
  const fallback = setTimeout(reload, waitMs);
  container.addEventListener("controllerchange", () => {
    clearTimeout(fallback);
    reload();
  });
  waiting.postMessage({ type: "SKIP_WAITING" });
}
