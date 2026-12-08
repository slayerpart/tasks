import { useId, useState } from "react";
import { routePath } from "../../app/router.ts";
import { useAppSnapshot } from "../../app/store-context.tsx";
import { failureText } from "../../sync/account.ts";
import { useSync } from "../../sync/sync-context.tsx";
import buttons from "../../ui/buttons.module.css";
import { Dialog } from "../../ui/Dialog.tsx";
import { downloadCopy } from "../../ui/download.ts";
import styles from "./DeleteAccount.module.css";
import { providerNames } from "./providers.ts";
import settings from "./SettingsScreen.module.css";

/** The word that the user types to delete the account. */
const confirmWord = "delete";

/** After a new sign-in, the provider sends the browser back to the settings. */
const returnPath = routePath({ screen: "settings" });

/**
 * Deletes the account with all lists on all devices, at once and with no undo. The user types
 * a word first, and can save a copy before. An old session must sign in again first.
 */
export function DeleteAccount({ email }: { email: string }) {
  const { account } = useSync();
  const { state } = useAppSnapshot();
  const textId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The providers for a new sign-in, when the session is too old to delete the account. */
  const [signInAgain, setSignInAgain] = useState<readonly string[] | null>(null);
  const ready = typed.trim().toLowerCase() === confirmWord;

  function close(): void {
    if (busy) return;
    setOpen(false);
    setTyped("");
    setError(null);
    setSignInAgain(null);
  }

  async function remove(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const result = await account.deleteAccount();
      // After a success, the app starts again as on a new device.
      if (result === null) return;
      if (result.kind === "signInAgain") {
        const providers = await account.providers();
        setSignInAgain(providers.kind === "ok" ? providers.value : []);
        return;
      }
      setError(failureText(result));
    } catch (failure) {
      console.error("Could not delete the account.", failure);
      setError("Could not delete the account. Reload the app and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signIn(provider: string): Promise<void> {
    setBusy(true);
    setError(null);
    const failure = await account.signIn(provider, returnPath);
    // After a success, the browser goes to the provider.
    if (failure !== null) {
      setError(failureText(failure));
      setBusy(false);
    }
  }

  return (
    <>
      <div className={settings["actions"]}>
        <button
          type="button"
          className={buttons["dangerOutline"]}
          onClick={() => {
            setOpen(true);
          }}
        >
          Delete account
        </button>
      </div>
      <Dialog
        open={open}
        title={signInAgain === null ? "Delete your account?" : "Sign in again first"}
        alert={{ descriptionId: textId }}
        step={signInAgain === null ? "confirm" : "signIn"}
        onClose={close}
      >
        {signInAgain === null ? (
          <>
            <p id={textId} className={settings["dialogText"]}>
              All lists and tasks of <strong>{email}</strong> are deleted on all devices, at once.
              You cannot undo this.
            </p>
            <div className={buttons["group"]}>
              <button
                type="button"
                className={buttons["button"]}
                onClick={() => {
                  downloadCopy(state);
                }}
              >
                Download a copy
              </button>
            </div>
            <label className={styles["field"]}>
              <span>Type “{confirmWord}” to confirm</span>
              <input
                type="text"
                className={styles["input"]}
                value={typed}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                data-initial-focus
                onChange={(event) => {
                  setTyped(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && ready && !busy) void remove();
                }}
              />
            </label>
          </>
        ) : (
          <>
            <p id={textId} className={settings["dialogText"]}>
              For your safety, an account can only be deleted soon after a sign-in. Sign in again,
              then delete the account.
            </p>
            <div className={settings["actions"]}>
              {signInAgain.map((provider) => (
                <button
                  key={provider}
                  type="button"
                  className={buttons["button"]}
                  aria-disabled={busy}
                  data-initial-focus={provider === signInAgain[0] || undefined}
                  onClick={() => {
                    if (!busy) void signIn(provider);
                  }}
                >
                  Continue with {providerNames[provider] ?? provider}
                </button>
              ))}
            </div>
          </>
        )}
        <p className={buttons["error"]} role="alert">
          {error}
        </p>
        <div className={buttons["group"]}>
          <button type="button" className={buttons["button"]} aria-disabled={busy} onClick={close}>
            Cancel
          </button>
          {signInAgain === null && (
            <button
              type="button"
              className={buttons["danger"]}
              aria-disabled={!ready || busy}
              onClick={() => {
                if (ready && !busy) void remove();
              }}
            >
              Delete account
            </button>
          )}
        </div>
      </Dialog>
    </>
  );
}
