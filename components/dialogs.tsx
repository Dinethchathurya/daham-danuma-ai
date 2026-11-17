"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, X } from "lucide-react";
import { GRADES, StudyError, type Account, type Grade } from "../lib/contracts";
import { isDemo, studyApi } from "../lib/study-api";

export function Modal({ title, children, onClose, className = "" }: {
  title: string; children: ReactNode; onClose: () => void; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} className={`modal ${className}`} aria-label={title} onCancel={(event) => {
      event.preventDefault();
      onClose();
    }} onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div className="modal-content">
        <button className="icon-button modal-close" aria-label="Close dialog" onClick={onClose}><X size={20} /></button>
        {children}
      </div>
    </dialog>
  );
}

export function AccountDialog({ view, account, currentGrade, onView, onClose, onSession, onSave, onGuestGrade }: {
  view: "login" | "signup" | "settings";
  account: Account | null;
  currentGrade: Grade;
  onView: (view: "login" | "signup" | "settings") => void;
  onClose: () => void;
  onSession: (account: Account | null) => void;
  onSave: (account: Account) => void;
  onGuestGrade: (grade: Grade) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const settings = view === "settings";
  const signup = view === "signup";
  const title = settings ? "Study settings" : signup ? "Create an account" : "Welcome back";

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(error instanceof StudyError ? error.message : "That didn’t work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name") ?? "").trim();
    const email = String(fields.get("email") ?? "").trim();
    const password = String(fields.get("password") ?? "");

    void perform(async () => {
      if ((signup || (settings && account)) && !name) throw new StudyError("Enter a display name.");
      if (settings) {
        const grade = Number(fields.get("defaultGrade")) as Grade;
        if (account) onSave(await studyApi.updateAccount({ name, defaultGrade: grade }));
        else onGuestGrade(grade);
        onClose();
      } else {
        onSession(signup ? await studyApi.signup({ name, email, password }) : await studyApi.login({ email, password }));
      }
    });
  }

  return (
    <Modal title={title} onClose={() => { if (!busy) onClose(); }}>
      <h2>{title}</h2>
      <p className="modal-description">
        {settings ? "Choose a default grade for new conversations." : "Keep your study conversations together."}
      </p>
      {isDemo && <p className="demo-note">
        {settings ? "Demo settings and chats stay in this browser." : "Demo account. Use a made-up email and a password you don’t use elsewhere."}
      </p>}
      <form className="account-form" onSubmit={submit} aria-busy={busy}>
        {(signup || (settings && account)) && (
          <label>Display name<input name="name" autoComplete="nickname" maxLength={50} required defaultValue={account?.name} /></label>
        )}
        {settings ? (
          <>
            {account && <p className="account-email"><strong>Email</strong><br />{account.email}</p>}
            <label>Default grade
              <select name="defaultGrade" defaultValue={account?.defaultGrade ?? currentGrade}>
                {GRADES.map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
              </select>
            </label>
          </>
        ) : (
          <>
            <label>Email address<input type="email" name="email" autoComplete="email" maxLength={254} placeholder="student@example.test" required /></label>
            <label>Password<input type="password" name="password" autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : undefined} maxLength={128} required />
              {signup && <small>Use at least 8 characters.</small>}
            </label>
          </>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="primary-button" disabled={busy}>
          {busy ? "Please wait…" : settings ? "Save settings" : signup ? "Create account" : "Log in"}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
      {!settings ? (
        <p className="modal-footer">{signup ? "Already have an account?" : "New here?"}{" "}
          <button className="text-button" disabled={busy} onClick={() => onView(signup ? "login" : "signup")}>
            {signup ? "Log in" : "Create an account"}
          </button>
        </p>
      ) : account ? (
        <button className="text-button modal-footer" disabled={busy} onClick={() => {
          void perform(async () => { await studyApi.logout(); onSession(null); });
        }}>Log out</button>
      ) : (
        <button className="text-button modal-footer" disabled={busy} onClick={() => onView("login")}>Log in to an account</button>
      )}
    </Modal>
  );
}
