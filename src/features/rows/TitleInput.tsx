import { useLayoutEffect, useRef } from "react";
import styles from "./rows.module.css";

export type CommitReason = "enter" | "blur";

interface TitleInputProps {
  readonly initialTitle: string;
  readonly label: string;
  /** The label of the Enter key on a phone. "next" when Enter also opens a new row. */
  readonly enterKeyHint?: "next" | "done";
  /** Gets the trimmed title, which can be empty. */
  readonly onCommit: (title: string, reason: CommitReason) => void;
  readonly onCancel: () => void;
}

/** A title is one line of text. Line breaks, for example from a paste, become spaces. */
export function withoutLineBreaks(text: string): string {
  return text.replace(/[^\S\r\n]*[\r\n]+[^\S\r\n]*/g, " ");
}

/**
 * Keeps a title on one line before the browser changes the field. A paste or a drop with line
 * breaks inserts spaces in their place, and a new paragraph becomes a space.
 */
function insertWithoutLineBreaks(event: InputEvent): void {
  const field = event.target;
  if (!(field instanceof HTMLTextAreaElement)) return;
  const text =
    event.inputType === "insertParagraph" || event.inputType === "insertLineBreak"
      ? "\n"
      : (event.data ?? event.dataTransfer?.getData("text/plain") ?? null);
  if (text === null || !/[\r\n]/.test(text)) return;
  event.preventDefault();
  field.setRangeText(withoutLineBreaks(text), field.selectionStart, field.selectionEnd, "end");
  growWithText(field);
}

/** The field grows with its text, so the user sees the whole title while typing. */
function growWithText(field: HTMLTextAreaElement): void {
  field.style.blockSize = "auto";
  field.style.blockSize = `${String(field.scrollHeight)}px`;
}

/**
 * A text field for the title of a task or a list. Long titles wrap to more lines. Enter and
 * blur commit, Escape cancels.
 */
export function TitleInput({
  initialTitle,
  label,
  enterKeyHint = "next",
  onCommit,
  onCancel,
}: TitleInputProps) {
  // Enter and Escape remove the field, and the browser then sends a blur. Only the first counts.
  const finished = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const element = field.current;
    if (element === null) return undefined;
    growWithText(element);
    // The caret starts at the end of the title, as in a one-line field.
    element.setSelectionRange(element.value.length, element.value.length);
    element.addEventListener("beforeinput", insertWithoutLineBreaks);
    return () => {
      element.removeEventListener("beforeinput", insertWithoutLineBreaks);
    };
  }, []);

  function finish(action: () => void): void {
    if (finished.current) return;
    finished.current = true;
    action();
  }

  return (
    <textarea
      ref={field}
      className={styles["titleInput"]}
      aria-label={label}
      defaultValue={initialTitle}
      enterKeyHint={enterKeyHint}
      maxLength={500}
      rows={1}
      autoFocus
      onInput={(event) => {
        growWithText(event.currentTarget);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          const title = event.currentTarget.value.trim();
          finish(() => {
            onCommit(title, "enter");
          });
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(onCancel);
        }
      }}
      onBlur={(event) => {
        const title = event.currentTarget.value.trim();
        finish(() => {
          onCommit(title, "blur");
        });
      }}
    />
  );
}
