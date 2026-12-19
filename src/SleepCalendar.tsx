import { hoursLevel, isSuspect, type Day } from "./data/days";
import { formatDay, STRINGS, type Lang } from "./i18n";

/** Hours slept on a weekday calendar: darker = longer, outlined = not logged. */
export function SleepCalendar({ days, lang }: { days: Day[]; lang: Lang }) {
  const t = STRINGS[lang];
  const lead = (new Date(`${days[0].iso}T00:00`).getDay() + 6) % 7; // Monday first
  return (
    <section className="card">
      <div className="card-head"><h2>{t.calendarTitle}</h2></div>
      <div className={days.length > 30 ? "cal dense" : "cal"}>
        {t.weekdays.map((d, i) => <span key={i} className="cal-h" aria-hidden="true">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d) => {
          const label = `${formatDay(d.iso, lang)}: ${d.hours === null ? t.notLogged : t.hours(d.hours)}`;
          return (
            <span key={d.iso} className={d.hours === null ? "cell none" : `cell h${hoursLevel(d.hours)}`} title={label} role="img" aria-label={label}>
              {d.hours !== null && `${Math.round(d.hours * 10) / 10}${isSuspect(d) ? "?" : ""}`}
            </span>
          );
        })}
      </div>
      <ul className="legend cal-legend">
        {t.shades.map((s, i) => <li key={s}><i className={`sw h${i}`} />{s}</li>)}
        <li><i className="sw none" />{t.notLogged}</li>
      </ul>
    </section>
  );
}
