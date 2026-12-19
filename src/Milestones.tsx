import { useState, type FormEvent } from "react";
import type { Milestone } from "./data/milestones";
import { checkPasscode, passcodeSet } from "./passcode";
import { formatDay, STRINGS, type Lang } from "./i18n";

interface Props {
  items: Milestone[];
  lang: Lang;
  unlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
}

/** Five numbered decisions, oldest first: down the page on a phone, across it on wider screens.
 *  Evenly spaced, not to scale. Names stay behind the passcode (decisions 0008, 0011). */
export function Milestones({ items, lang, unlocked, onUnlock, onLock }: Props) {
  const t = STRINGS[lang];
  const [asking, setAsking] = useState(false);
  const day = (iso: string) => formatDay(iso, lang, { day: "numeric", month: "short", year: "numeric" });
  return (
    <section className="card">
      <div className="card-head">
        <h2>{t.milestonesTitle}</h2>
        <button className="chip" aria-expanded={unlocked ? undefined : asking} onClick={() => (unlocked ? onLock() : setAsking(!asking))}>
          {unlocked ? `🔓 ${t.hideNames}` : `🔒 ${t.showNames}`}
        </button>
      </div>
      {!unlocked && asking && <Passcode lang={lang} onUnlock={() => { setAsking(false); onUnlock(); }} />}
      <ol className="milestones">
        {items.map((m, i) => {
          const s = t.milestone[m.key];
          return (
            <li key={m.key} className={m.iso ? "" : "undated"}>
              <span className="m-dot" aria-hidden="true">{i + 1}</span>
              <span className="m-text">
                <span className="m-date">{m.iso ? (m.until ? t.span(m.iso, m.until) : day(m.iso)) : t.dateNeeded}</span>
                {unlocked ? <><b>{s.title} <span aria-hidden="true">{s.icon}</span></b><span>{s.what}</span></> : <span>{t.milestoneHidden}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Passcode({ lang, onUnlock }: { lang: Lang; onUnlock: () => void }) {
  const t = STRINGS[lang];
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!passcodeSet()) return <p className="muted">{t.notSetUp}</p>;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await checkPasscode(code);
    setBusy(false);
    setWrong(!ok);
    if (ok) onUnlock();
  };
  return (
    <form className="lock" onSubmit={submit}>
      <input
        type="password" autoFocus autoComplete="current-password" aria-label={t.passcode} placeholder={t.passcode}
        value={code} onChange={(e) => { setCode(e.target.value); setWrong(false); }}
      />
      <button className="primary" type="submit" disabled={busy || !code}>{t.unlock}</button>
      <p className="lock-msg" role="status">{wrong ? t.wrongCode : ""}</p>
    </form>
  );
}
