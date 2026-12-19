import { useEffect, useMemo, useRef, useState } from "react";
import { clockAxis, DAY_START, isSuspect, type Day } from "./data/days";
import type { Milestone } from "./data/milestones";
import { formatDay, STRINGS, type Lang } from "./i18n";

interface Props { days: Day[]; milestones: Milestone[]; lang: Lang; unlocked: boolean }

const TOP = 22, SLEEP_H = 210, LANE_H = 30, LEFT = 62, RIGHT = 6, AXIS_H = 22;

const clock = (afterStart: number) => {
  const m = (afterStart + DAY_START) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;
};

/** The sheet as one picture (decision 0011). Every column is a day: sleep drawn at its clock time,
 *  then mood, appetite, body, red days and (unlocked) medication lined up beneath it. */
export function DayChart({ days, milestones, lang, unlocked }: Props) {
  const t = STRINGS[lang];
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const axis = useMemo(() => clockAxis(days), [days]);
  const slot = (width - LEFT - RIGHT) / days.length;
  const w = Math.min(22, Math.max(1.5, slot - (slot > 6 ? 2 : 1)));
  const x = (i: number) => LEFT + i * slot + (slot - w) / 2;
  const y = (m: number) => TOP + ((m - axis.from) / (axis.to - axis.from)) * SLEEP_H;
  const r = Math.min(4, w / 2);
  const lanes = ["mood", "appetite", "body", "flag", ...(unlocked ? (["li", "mirt"] as const) : [])] as (keyof typeof t.lane)[];
  const laneY = (k: number) => TOP + SLEEP_H + 12 + k * LANE_H; // top of lane k
  const height = laneY(lanes.length) + AXIS_H;
  const maxLi = Math.max(1, ...days.map((d) => (d.li?.kind === "taken" ? d.li.mg ?? 0 : 0)));
  const maxMirt = Math.max(1, ...days.map((d) => d.mirtMg ?? 0));
  const labels = [...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])];
  const marks = milestones.map((m, i) => ({ n: i + 1, at: days.findIndex((d) => d.iso === m.iso) })).filter((m) => m.at >= 0);
  const picked = days.find((d) => d.iso === sel) ?? null;

  const half = LANE_H / 2 - 4;
  const up = (cls: string, i: number, mid: number, h = half) => <rect className={cls} x={x(i)} y={mid - h - 0.5} width={w} height={h} rx={Math.min(2, r)} />;
  const down = (cls: string, i: number, mid: number, h = half) => <rect className={cls} x={x(i)} y={mid + 0.5} width={w} height={h} rx={Math.min(2, r)} />;

  const mark = (lane: (typeof lanes)[number], d: Day, i: number, top: number) => {
    const mid = top + LANE_H / 2, base = top + LANE_H - 4, tall = LANE_H - 8;
    switch (lane) {
      case "mood": return <>{d.moodUp && up("c-good", i, mid)}{d.moodDown.length > 0 && down("c-hard", i, mid)}</>;
      case "appetite": return <>
        {(d.appetite === "good" || d.appetite === "mixed") && up("c-good", i, mid)}
        {d.appetite !== null && d.appetite !== "good" && down("c-hard", i, mid)}
      </>;
      case "body": return d.body.length > 0 && down("c-hard", i, mid);
      case "flag": return d.flag && <rect className={`c-${d.flag}`} x={x(i)} y={top + 5} width={w} height={LANE_H - 10} rx={Math.min(3, r)} />;
      case "li": {
        if (!d.li) return null;
        if (d.li.kind === "missed") return <rect className="c-missed" x={x(i)} y={base - 3} width={w} height={3} />;
        const h = d.li.mg ? (d.li.mg / maxLi) * tall : tall;
        return <rect className="c-med" x={x(i)} y={base - h} width={w} height={h} rx={Math.min(2, r)} />;
      }
      case "mirt": return d.mirtMg !== null && <rect className="c-med" x={x(i)} y={base - (d.mirtMg / maxMirt) * tall} width={w} height={(d.mirtMg / maxMirt) * tall} rx={Math.min(2, r)} />;
    }
  };

  return (
    <section className="card">
      <div className="card-head"><h2>{t.daysTitle}</h2></div>
      <ul className="legend">
        <li><i className="sw c-sleep" />{t.mainSleep}</li>
        <li><i className="sw c-extra" />{t.extraSleep}</li>
        <li><i className="sw c-good" />{t.better} ↑</li>
        <li><i className="sw c-hard" />{t.harder} ↓</li>
        <li><i className="sw c-severe" />{t.severe}</li>
        <li><i className="sw c-nosleep" />{t.nosleep}</li>
        {unlocked && <li><i className="sw c-missed" />{t.missed}</li>}
      </ul>
      <div className="chart" ref={wrap}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t.daysTitle} onMouseLeave={() => setSel(null)}>
          {axis.ticks.map((m) => (
            <g key={m}>
              <line className="grid" x1={LEFT} x2={width - RIGHT} y1={y(m)} y2={y(m)} />
              <text className="axis" x={LEFT - 8} y={y(m) + 4} textAnchor="end">{clock(m)}</text>
            </g>
          ))}
          {lanes.map((l, k) => (
            <g key={l}>
              <line className="grid" x1={LEFT} x2={width - RIGHT} y1={l === "li" || l === "mirt" ? laneY(k) + LANE_H - 4 : laneY(k) + LANE_H / 2} y2={l === "li" || l === "mirt" ? laneY(k) + LANE_H - 4 : laneY(k) + LANE_H / 2} />
              <text className="axis lane" x={LEFT - 8} y={laneY(k) + LANE_H / 2 + 4} textAnchor="end">{t.lane[l]}</text>
            </g>
          ))}
          {marks.map((m) => {
            const cx = x(m.at) + w / 2;
            return (
              <g key={m.n} className="ms-mark">
                <line x1={cx} x2={cx} y1={TOP - 4} y2={laneY(lanes.length)} />
                <circle cx={cx} cy={10} r={9} />
                <text x={cx} y={14} textAnchor="middle">{m.n}</text>
              </g>
            );
          })}
          {days.map((d, i) => (
            <g key={d.iso} className={sel && sel !== d.iso ? "col dim" : "col"}>
              {d.blocks.map((b, j) => (
                <rect key={j} className={b.extra ? "c-extra" : "c-sleep"} x={x(i)} y={y(b.from)} width={w} height={Math.max(2, y(Math.min(b.to, axis.to)) - y(b.from))} rx={r} />
              ))}
              {isSuspect(d) && <text className="suspect" x={x(i) + w / 2} y={TOP + SLEEP_H * 0.6} textAnchor="middle">?</text>}
              {lanes.map((l, k) => <g key={l}>{mark(l, d, i, laneY(k))}</g>)}
              <rect
                className="hit" x={LEFT + i * slot} y={0} width={slot} height={height}
                onMouseEnter={() => setSel(d.iso)} onClick={() => setSel(d.iso)}
              />
            </g>
          ))}
          {labels.map((i) => (
            <text key={i} className="axis" x={i === 0 ? LEFT : i === days.length - 1 ? width - RIGHT : x(i) + w / 2} y={height - 5}
              textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"}>
              {formatDay(days[i].iso, lang)}
            </text>
          ))}
        </svg>
      </div>
      <p className="detail" aria-live="polite">{picked ? <><b>{formatDay(picked.iso, lang, { weekday: "short", day: "numeric", month: "short" })}</b> · {describe(picked, lang, unlocked).join(" · ")}</> : <span className="muted">{t.tapDay}</span>}</p>
      <div className="sr-only"><table>
        <caption>{t.daysTitle}</caption>
        <tbody>{days.map((d) => <tr key={d.iso}><th scope="row">{formatDay(d.iso, lang)}</th><td>{describe(d, lang, unlocked).join(", ")}</td></tr>)}</tbody>
      </table></div>
    </section>
  );
}

/** A day in a few words (used by the tap line and the screen-reader table). */
function describe(d: Day, lang: Lang, unlocked: boolean): string[] {
  const t = STRINGS[lang];
  const main = d.blocks.find((b) => !b.extra);
  const out = [d.hours === null ? t.notLogged : t.hours(d.hours)];
  if (main) out.push(`${clock(main.from)}–${clock(main.to)}`);
  if (d.flag) out.push(t[d.flag]);
  if (d.moodUp) out.push(t.tag.goodMood);
  out.push(...[...d.moodDown, ...d.body].map((k) => t.tag[k]));
  if (d.appetite) out.push(t.appetiteState[d.appetite]);
  if (unlocked && d.li) out.push(`${t.lane.li} ${d.li.kind === "missed" ? t.missed : d.li.mg ? t.mg(d.li.mg) : "✓"}`);
  if (unlocked && d.mirtMg !== null) out.push(`${t.lane.mirt} ${t.mg(d.mirtMg)}`);
  return out;
}
