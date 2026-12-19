import type { EffectRow } from "./data/effects";
import { formatDay, STRINGS, type Lang } from "./i18n";

const MAX_ROWS = 6;

interface Props { rows: EffectRow[]; days: string[]; lang: Lang; unlocked: boolean }

/** What each medicine or herb was meant to do: one row per effect, a mark on each day it was noted.
 *  The days line up with the chart above. Wording stays behind the passcode (decision 0012). */
export function Effects({ rows, days, lang, unlocked }: Props) {
  const t = STRINGS[lang];
  const shown = rows.slice(-MAX_ROWS); // the newest, when there are many
  const hidden = rows.length - shown.length;
  return (
    <section className="card">
      <div className="card-head"><h2>{t.effectsTitle}</h2>{hidden > 0 && <span className="muted">{t.more(hidden)}</span>}</div>
      {shown.length === 0 ? <p className="muted e-none">{t.effectsNone}</p> : (
        <ul className="effects">
          {shown.map((r, i) => {
            const name = unlocked ? r.name : `🔒 ${t.effectHidden(hidden + i + 1)}`;
            const dates = r.days.map((d) => formatDay(d, lang)).join(", ");
            return (
              <li key={r.name}>
                <span className="e-name" title={name}>{name}</span>
                <span className="e-track" role="img" aria-label={dates} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                  {r.days.map((d) => <i key={d} title={formatDay(d, lang)} style={{ gridColumn: days.indexOf(d) + 1 }} />)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
