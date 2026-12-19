/**
 * All user-visible copy, English + 中文. Components never hard-code strings (AGENTS.md).
 * The page is pictures first (decision 0011): labels stay to a few words, no sentences.
 */
import type { AppetiteState, TagKey } from "./data/keywords";
import type { MilestoneKey } from "./data/milestones";

export type Lang = "en" | "zh";

export const RANGES = [7, 14, 30, 90] as const;
export type RangeDays = (typeof RANGES)[number];

const h1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

const en = {
  title: "Pink of Health",
  range: { 7: "Past week", 14: "Past 2 weeks", 30: "Past month", 90: "Past 3 months" } as Record<RangeDays, string>,
  rangeLabel: "Time range",
  langToggle: "中文",
  langToggleLabel: "Switch to Chinese",
  loading: "Fetching the latest log…",
  error: "Couldn't reach the sheet.",
  retry: "Retry",
  updated: (t: string) => `Updated ${t}`,
  refresh: "Refresh",

  milestonesTitle: "Medication milestones",
  milestone: {
    amisulprideTaper: { title: "Amisulpride", what: "Taper begins", icon: "↘" },
    mirtazapineTaper: { title: "Mirtazapine", what: "Weaning begins", icon: "↘" },
    mirtazapineStop: { title: "Mirtazapine", what: "Daily dose reaches 0", icon: "✓" },
    tcm: { title: "TCM", what: "Herbal course", icon: "＋" },
    lithiumBack: { title: "Lithium", what: "Back to 400 mg", icon: "↗" },
  } as Record<MilestoneKey, { title: string; what: string; icon: string }>,
  milestoneHidden: "Medication change",
  dateNeeded: "Date needed",
  span: (a: string, b: string) => formatSpan(a, b, "en"),
  showNames: "Show medication",
  hideNames: "Hide medication",
  passcode: "Passcode",
  unlock: "Unlock",
  wrongCode: "That's not the passcode",
  notSetUp: "No passcode set up yet",

  avgSleep: "average sleep",
  hUnit: "h",
  broken: "broken nights",
  logged: "nights logged",
  of: (k: number, n: number) => `${k}/${n}`,

  daysTitle: "Day by day",
  mainSleep: "Sleep",
  extraSleep: "Back to sleep",
  better: "Good",
  harder: "Hard",
  lane: { mood: "Mood", appetite: "Appetite", body: "Body", flag: "Red days", li: "Lithium", mirt: "Mirtaz." },
  severe: "Severe",
  nosleep: "No sleep",
  tapDay: "Tap a day",
  notLogged: "not logged",
  hours: (n: number) => `${h1(n)} h`,
  missed: "missed",
  mg: (n: number) => `${n} mg`,
  day: "Day",

  effectsTitle: "Intended side effects",
  effectHidden: (n: number) => `Effect ${n}`,
  effectsNone: "None noted yet",
  more: (n: number) => `+${n}`,

  calendarTitle: "Sleep calendar",
  weekdays: ["M", "T", "W", "T", "F", "S", "S"],
  shades: ["<4 h", "4–6", "6–8", "8+"],

  tag: {
    rested: "rested", unrested: "unrested", wokeOften: "woke often", coldSweat: "cold sweats",
    nausea: "nausea", headache: "headache", gut: "stomach upset", lowMood: "low mood",
    anxious: "anxiety", irritable: "irritability", goodMood: "upbeat mood",
    goodAppetite: "good appetite", dipAppetite: "appetite dipped", poorAppetite: "poor appetite",
  } as Record<TagKey, string>,
  appetiteState: { good: "good appetite", mixed: "mixed appetite", dipped: "appetite dipped", poor: "poor appetite" } as Record<AppetiteState, string>,
};

const zh: typeof en = {
  title: "粉红健康",
  range: { 7: "过去一周", 14: "过去两周", 30: "过去一个月", 90: "过去三个月" },
  rangeLabel: "时间范围",
  langToggle: "EN",
  langToggleLabel: "切换到英文",
  loading: "正在获取最新记录…",
  error: "无法连接表格。",
  retry: "重试",
  updated: (t) => `更新于 ${t}`,
  refresh: "刷新",

  milestonesTitle: "用药里程碑",
  milestone: {
    amisulprideTaper: { title: "氨磺必利", what: "开始减量", icon: "↘" },
    mirtazapineTaper: { title: "米氮平", what: "开始逐步停药", icon: "↘" },
    mirtazapineStop: { title: "米氮平", what: "每日剂量降至 0", icon: "✓" },
    tcm: { title: "中药", what: "中药疗程", icon: "＋" },
    lithiumBack: { title: "锂盐", what: "恢复到 400 mg", icon: "↗" },
  },
  milestoneHidden: "用药调整",
  dateNeeded: "待补日期",
  span: (a, b) => formatSpan(a, b, "zh"),
  showNames: "显示药物",
  hideNames: "隐藏药物",
  passcode: "密码",
  unlock: "解锁",
  wrongCode: "密码不对",
  notSetUp: "尚未设置密码",

  avgSleep: "平均睡眠",
  hUnit: "小时",
  broken: "中断的夜晚",
  logged: "已记录夜晚",
  of: (k, n) => `${k}/${n}`,

  daysTitle: "每日概览",
  mainSleep: "睡眠",
  extraSleep: "回笼觉",
  better: "好",
  harder: "难",
  lane: { mood: "情绪", appetite: "胃口", body: "身体", flag: "红色日", li: "锂盐", mirt: "米氮平" },
  severe: "严重",
  nosleep: "没睡",
  tapDay: "点击某天",
  notLogged: "未记录",
  hours: (n) => `${h1(n)} 小时`,
  missed: "漏服",
  mg: (n) => `${n} mg`,
  day: "日期",

  effectsTitle: "预期副作用",
  effectHidden: (n) => `作用 ${n}`,
  effectsNone: "还没有记录",
  more: (n) => `+${n}`,

  calendarTitle: "睡眠日历",
  weekdays: ["一", "二", "三", "四", "五", "六", "日"],
  shades: ["<4 小时", "4–6", "6–8", "8+"],

  tag: {
    rested: "精神好", unrested: "没睡好", wokeOften: "常醒", coldSweat: "冒冷汗",
    nausea: "恶心", headache: "头痛", gut: "肠胃不适", lowMood: "情绪低落",
    anxious: "焦虑", irritable: "易怒", goodMood: "心情好",
    goodAppetite: "胃口好", dipAppetite: "胃口下降", poorAppetite: "胃口差",
  },
  appetiteState: { good: "胃口好", mixed: "胃口时好时差", dipped: "胃口下降", poor: "胃口差" },
};

export const STRINGS: Record<Lang, typeof en> = { en, zh };

const locale = (lang: Lang) => (lang === "zh" ? "zh-CN" : "en-GB");

export function formatTime(d: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { hour: "2-digit", minute: "2-digit" }).format(d);
}

export function formatDay(iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(locale(lang), opts).format(new Date(y, m - 1, d));
}

/** "9 Feb – 12 Mar 2026" / "2026年2月9日 – 3月12日": the year is written once when both share it. */
export function formatSpan(a: string, b: string, lang: Lang): string {
  const short: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  const full: Intl.DateTimeFormatOptions = { ...short, year: "numeric" };
  const same = a.slice(0, 4) === b.slice(0, 4);
  return `${formatDay(a, lang, same && lang === "en" ? short : full)} – ${formatDay(b, lang, same && lang === "zh" ? short : full)}`;
}
