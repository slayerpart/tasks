/** The local storage, or one that keeps nothing when the browser blocks it. */
export function safeStorage(window: Window): Pick<Storage, "getItem" | "setItem"> {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}
