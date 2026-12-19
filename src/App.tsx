import { useCallback, useEffect, useMemo, useState } from "react";
import { buildDays } from "./data/days";
import { effectRows } from "./data/effects";
import { loadFlags, type FlagData } from "./data/flags";
import { lithiumRuns } from "./data/meds";
import { loadMilestones, type Milestone } from "./data/milestones";
import type { Night } from "./data/parse";
import { defaultFetch, loadNights } from "./data/sheet";
import { summarise } from "./data/stats";
import { formatTime, RANGES, STRINGS, type Lang, type RangeDays } from "./i18n";
import { unlockToken } from "./passcode";
import { Cross } from "./Cross";
import { CrossField } from "./CrossField";
import { DayChart } from "./DayChart";
import { Effects } from "./Effects";
import { Milestones } from "./Milestones";
import { SleepCalendar } from "./SleepCalendar";

// Per-viewer conveniences only; the app works without storage.
const load = <T,>(k: string, ok: (v: string) => boolean, d: T): T => {
  try { const v = localStorage.getItem(k); return v !== null && ok(v) ? (JSON.parse(v) as T) : d; } catch { return d; }
};
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; nights: Night[]; flags: FlagData; milestones: Milestone[]; at: Date };

/** One page (decision 0011): milestones, three numbers, the day-by-day picture, a sleep calendar. */
export default function App() {
  const [lang, setLang] = useState<Lang>(() => load("lang", (v) => v === '"en"' || v === '"zh"', "en"));
  const [range, setRange] = useState<RangeDays>(() => load("days", (v) => RANGES.includes(Number(v) as RangeDays), 30));
  const [unlocked, setUnlocked] = useState(() => unlockToken() !== "" && load("meds", () => true, "") === unlockToken());
  const [state, setState] = useState<State>({ status: "loading" });
  const t = STRINGS[lang];

  // "Backend" = the viewer's browser fetching the sheet's CSV from Google on every load.
  const fetchData = useCallback(() => {
    setState({ status: "loading" });
    Promise.all([loadNights(new Date()), loadFlags(defaultFetch), loadMilestones(defaultFetch)])
      .then(([nights, flags, milestones]) => setState({ status: "ready", nights, flags, milestones, at: new Date() }))
      .catch(() => setState({ status: "error" }));
  }, []);

  useEffect(fetchData, [fetchData]);
  useEffect(() => { save("lang", lang); document.documentElement.lang = lang === "zh" ? "zh-CN" : "en"; document.title = t.title; }, [lang, t.title]);
  useEffect(() => save("days", range), [range]);

  const view = useMemo(() => {
    if (state.status !== "ready") return null;
    const { nights, flags, at } = state;
    const days = buildDays(nights, flags.byDay, lithiumRuns(nights, at), range, at);
    return { s: summarise(nights, range, at), days, effects: effectRows(nights, days.map((d) => d.iso)) };
  }, [state, range]);

  return (
    <>
      <CrossField />
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><Cross /></span><span className="brand-name">{t.title}</span>
        </div>
        <div className="controls">
          <select aria-label={t.rangeLabel} value={range} onChange={(e) => setRange(Number(e.target.value) as RangeDays)}>
            {RANGES.map((d) => <option key={d} value={d}>{t.range[d]}</option>)}
          </select>
          <button className="lang" aria-label={t.langToggleLabel} onClick={() => setLang(lang === "en" ? "zh" : "en")}>
            {t.langToggle}
          </button>
        </div>
      </header>

      <main>
        {state.status !== "ready" || !view ? (
          <div className="card center">
            {state.status === "loading" ? (
              <><div className="pulse"><Cross /></div><p className="muted">{t.loading}</p></>
            ) : (
              <><p>{t.error}</p><button className="primary" onClick={fetchData}>{t.retry}</button></>
            )}
          </div>
        ) : (
          <>
            <Milestones
              items={state.milestones} lang={lang} unlocked={unlocked}
              onUnlock={() => { setUnlocked(true); save("meds", unlockToken()); }}
              onLock={() => { setUnlocked(false); save("meds", ""); }}
            />
            <ul className="stats">
              <li><b>{view.s.avgHours === null ? "—" : view.s.avgHours.toFixed(1)}<small>{t.hUnit}</small></b><span>{t.avgSleep}</span></li>
              <li><b>{t.of(view.s.fragmented, view.s.nights.length)}</b><span>{t.broken}</span></li>
              <li><b>{t.of(view.s.nights.length, range)}</b><span>{t.logged}</span></li>
            </ul>
            <DayChart days={view.days} milestones={state.milestones} lang={lang} unlocked={unlocked} />
            <Effects rows={view.effects} days={view.days.map((d) => d.iso)} lang={lang} unlocked={unlocked} />
            <SleepCalendar days={view.days} lang={lang} />
            <button className="updated" onClick={fetchData} aria-label={t.refresh}>↻ {t.updated(formatTime(state.at, lang))}</button>
          </>
        )}
      </main>
    </>
  );
}
