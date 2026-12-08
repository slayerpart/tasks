import { exportData } from "../model/export.ts";
import type { State } from "../model/types.ts";

/** Saves the data as a JSON file in the downloads of the browser. */
export function downloadJson(data: unknown, fileName: string): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // The download has its own copy now.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

/** Saves a copy of the lists and settings as a JSON file with the date in its name. */
export function downloadCopy(state: State): void {
  const date = new Date();
  downloadJson(exportData(state, date), `tasks-${date.toISOString().slice(0, 10)}.json`);
}
