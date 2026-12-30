import { INTL_LOCALE } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/types/i18n";

export function formatRupiah(amount: number, lang: Locale): string {
  // Registering always means paying, so 0 means the admin hasn't set the fee yet.
  if (amount === 0) return getT(lang)("common.feeTba");
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}

export function formatDateTime(value: string | null, lang: Locale): string {
  if (!value) return "—";
  const formatted = new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
  return `${formatted} WIB`;
}

// "Senin, 18 Januari 2027 · 09.00 WIB"
export function formatEventStart(value: string, lang: Locale): string {
  const date = new Intl.DateTimeFormat(INTL_LOCALE[lang], { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(new Date(value));
  return `${date} · ${formatWibTime(value, lang)} WIB`;
}

// Date and time of an event on two lines, e.g. "10 Nov 2026" and "14.32 WIB".
export function formatDateTimeParts(value: string, lang: Locale): { date: string; time: string } {
  const at = new Date(value);
  const date = new Intl.DateTimeFormat(INTL_LOCALE[lang], { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(at);
  const time = new Intl.DateTimeFormat(INTL_LOCALE[lang], { timeStyle: "short", timeZone: "Asia/Jakarta" }).format(at);
  return { date, time: `${time} WIB` };
}

// Hours and minutes on the device clock, e.g. "14.32" in Indonesian.
export function formatTimeOfDay(ms: number, lang: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));
}

// Hours and minutes in WIB without the zone label, e.g. "14.32" (id) / "14:32" (en).
export function formatWibTime(value: string, lang: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(
    new Date(value),
  );
}

// A clock with whole days shown apart, e.g. "3 hari 04:59:58". The no-break space keeps the number with its unit.
export function formatCountdown(seconds: number, lang: Locale): string {
  const days = Math.floor(seconds / 86400);
  const clock = formatClock(seconds % 86400);
  if (days === 0) return clock;
  const unit = lang === "id" ? "hari" : days === 1 ? "day" : "days";
  return `${days}\u00a0${unit} ${clock}`;
}

// With seconds and without the zone label, e.g. "10.38.02" (id) / "10:38:02" (en).
export function formatWibClock(value: string, lang: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

// With seconds, for judging records where the order of submissions matters.
export function formatTimestamp(value: string, lang: Locale): string {
  const formatted = new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
  return `${formatted} WIB`;
}

// The competition description in the page's language: English when it is filled in, otherwise the Indonesian one.
export function competitionDescription(competition: { description: string; description_en: string | null }, lang: Locale): string {
  return (lang === "en" && competition.description_en?.trim()) || competition.description;
}

// Team size as a number of people: "3" for a fixed size, "1–3" for a range.
export function memberRange(min: number, max: number): string {
  return min === max ? `${max}` : `${min}–${max}`;
}

export function formatTeamSize(min: number, max: number, lang: Locale): string {
  const t = getT(lang);
  if (min !== max) return t("competition.people", { min, max });
  return t(min === 1 ? "competition.person" : "competition.persons", { count: min });
}

// Value for <input type="datetime-local">, in WIB.
export function toWibInputValue(value: string | null): string {
  if (!value) return "";
  const wib = new Date(new Date(value).getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 16);
}

// "12 Nov 2026" or "12–14 Nov 2026" for date-only values (no time zone shift).
export function formatDateRange(start: string, end: string | null, lang: Locale): string {
  const fmt = new Intl.DateTimeFormat(INTL_LOCALE[lang], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const from = new Date(`${start}T00:00:00Z`);
  if (!end || end === start) return fmt.format(from);
  return fmt.formatRange(from, new Date(`${end}T00:00:00Z`));
}

// Scores in the locale's own decimal style, at most two decimals: "95", "95,5" (id) / "95.5" (en).
export function formatScore(value: number, lang: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang], { maximumFractionDigits: 2 }).format(value);
}

// Change to a team total: "+100", "-10", "0".
export function formatPointsDelta(value: number, lang: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang], { maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(value);
}

// A submission's score change as the contest shows it: "+100", "−10" (minus sign) and "±0".
export function formatScoreDelta(value: number, lang: Locale): string {
  if (value === 0) return "±0";
  const formatted = new Intl.NumberFormat(INTL_LOCALE[lang], { maximumFractionDigits: 2 }).format(Math.abs(value));
  return `${value > 0 ? "+" : "−"}${formatted}`;
}

// A total that may be negative, with a minus sign: "250", "−40".
export function formatSignedScore(value: number, lang: Locale): string {
  const formatted = new Intl.NumberFormat(INTL_LOCALE[lang], { maximumFractionDigits: 2 }).format(Math.abs(value));
  return value < 0 ? `−${formatted}` : formatted;
}

// Runtime in seconds with two decimals, without the unit: 210 -> "0,21" (id) / "0.21" (en).
export function formatSeconds(ms: number, lang: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ms / 1000);
}

// Memory in MB with one decimal, without the unit: 18842 KB -> "18,4" (id) / "18.4" (en).
export function formatMegabytes(kb: number, lang: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kb / 1024);
}

// 3725 -> "01:02:05". Hours keep counting past 24 (a contest is at most 48 hours).
export function formatClock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

// 47 -> "0:47", for waits under a few minutes.
export function formatShortClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// 9000 -> "2 jam 30 menit" / "2 h 30 min".
export function formatDuration(seconds: number, lang: Locale): string {
  const t = getT(lang);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts = [
    h > 0 && t("cp.duration.hours", { count: h }),
    m > 0 && t("cp.duration.minutes", { count: m }),
    s > 0 && t("cp.duration.seconds", { count: s }),
  ].filter(Boolean);
  return parts.join(" ");
}

// Time spent away from the contest page: "< 1 detik", "12 detik", "2 menit 5 detik".
export function formatAwayDuration(ms: number, lang: Locale): string {
  if (ms < 1000) return getT(lang)("cp.focus.underSecond");
  return formatDuration(Math.round(ms / 1000), lang);
}
