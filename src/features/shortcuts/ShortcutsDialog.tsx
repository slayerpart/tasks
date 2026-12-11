import { useId, type ReactNode } from "react";
import buttons from "../../ui/buttons.module.css";
import { Dialog } from "../../ui/Dialog.tsx";
import {
  shortcutGroups,
  type Combination,
  type Key,
  type ShortcutGroup,
} from "./shortcut-groups.ts";
import styles from "./ShortcutsDialog.module.css";

interface ShortcutsDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

function KeyCap({ keyCap }: { readonly keyCap: Key }) {
  return (
    <kbd className={styles["key"]}>
      {keyCap.spoken === undefined ? (
        keyCap.label
      ) : (
        <>
          <span aria-hidden="true">{keyCap.label}</span>
          <span className={styles["visuallyHidden"]}>{keyCap.spoken}</span>
        </>
      )}
    </kbd>
  );
}

/** The number of keys at the start that all combinations share, such as ⌥ in ⌥↑ and ⌥↓. */
function sharedStart(combinations: readonly Combination[]): number {
  const [first, ...others] = combinations;
  if (first === undefined || others.length === 0) return 0;
  let count = 0;
  while (
    count < first.length - 1 &&
    others.every(
      (combination) =>
        count < combination.length - 1 && combination[count]?.label === first[count]?.label,
    )
  ) {
    count += 1;
  }
  return count;
}

/** The keys of a row. Keys that all combinations start with show once: ⌥ + ↑ or ↓. */
function Keys({ combinations }: { readonly combinations: readonly Combination[] }) {
  const shared = sharedStart(combinations);
  const start = combinations[0]?.slice(0, shared) ?? [];
  const parts: ReactNode[] = [];
  start.forEach((key, index) => {
    parts.push(<KeyCap key={`start-${String(index)}`} keyCap={key} />);
    parts.push(
      <span key={`plus-${String(index)}`} aria-hidden="true">
        +
      </span>,
    );
  });
  combinations.forEach((combination, alternative) => {
    if (alternative > 0) {
      parts.push(
        <span key={`or-${String(alternative)}`} className={styles["or"]}>
          or
        </span>,
      );
    }
    combination.slice(shared).forEach((key, index) => {
      if (index > 0) {
        parts.push(
          <span key={`plus-${String(alternative)}-${String(index)}`} aria-hidden="true">
            +
          </span>,
        );
      }
      parts.push(<KeyCap key={`key-${String(alternative)}-${String(index)}`} keyCap={key} />);
    });
  });
  return parts;
}

function Group({ group }: { readonly group: ShortcutGroup }) {
  const headingId = useId();
  return (
    <section className={styles["group"]} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles["groupTitle"]}>
        {group.title}
      </h3>
      <dl className={styles["rows"]}>
        {group.rows.map((row) => (
          <div key={row.action} className={styles["row"]}>
            <dt className={styles["keys"]}>
              <Keys combinations={row.combinations} />
            </dt>
            <dd className={styles["action"]}>{row.action}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** All keyboard shortcuts of the app. "?" opens it, and Settings has a button for it. */
export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  return (
    <Dialog open={open} title="Keyboard shortcuts" onClose={onClose}>
      {/*
        Only the list scrolls, so Close stays in view, and its focus does not scroll the list to
        its end. The list takes the focus, so the keyboard can scroll it too.
      */}
      <div className={styles["groups"]} role="group" aria-label="All shortcuts" tabIndex={0}>
        {shortcutGroups.map((group) => (
          <Group key={group.title} group={group} />
        ))}
      </div>
      <button type="button" className={buttons["button"]} data-initial-focus onClick={onClose}>
        Close
      </button>
    </Dialog>
  );
}
