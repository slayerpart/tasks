/**
 * Loads a file once, on the first call. React's `use` reads the `status` and `value` of a
 * promise, so a file that has loaded renders at once, with no empty frame. Without them, React
 * waits one step also for a promise that has already resolved.
 */
export function preload<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    if (promise === null) {
      const loading = load();
      loading.then(
        (value) => Object.assign(loading, { status: "fulfilled", value }),
        (reason: unknown) => Object.assign(loading, { status: "rejected", reason }),
      );
      promise = loading;
    }
    return promise;
  };
}
