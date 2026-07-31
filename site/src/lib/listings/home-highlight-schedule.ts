/**
 * Home Destaques schedule window (B6.4).
 *
 * DB stores timestamptz (UTC). Admin UI edits America/Sao_Paulo wall time
 * in Brazilian format: `dd/mm/aaaa - HH:mm` (24h, never AM/PM).
 * Brazil no longer observes DST → fixed offset UTC−3 is correct for SP.
 *
 * On-air window: (starts_at IS NULL OR now >= starts_at)
 *            AND (ends_at IS NULL OR now < ends_at).
 * Precedence with is_active: must be active AND within window (and complete).
 *
 * Home may lag the exact boundary until the next revalidate/request
 * (trade-off A — no cron).
 */

export const HERO_SCHEDULE_TIMEZONE = "America/Sao_Paulo";
/** Fixed offset used for admin wall time ↔ UTC (no DST). */
export const HERO_SCHEDULE_UTC_OFFSET = "-03:00";
/** Admin display / input pattern (pt-BR, 24h). */
export const HERO_SCHEDULE_DISPLAY_FORMAT = "dd/mm/aaaa - 23:59";

export type HeroScheduleStatus =
  | "inactive"
  | "scheduled"
  | "live"
  | "expired"
  | "incomplete";

export function isWithinHeroSchedule(input: {
  now?: Date;
  startsAt: string | null | undefined;
  endsAt: string | null | undefined;
}): boolean {
  const now = input.now ?? new Date();
  const startMs = parseInstantMs(input.startsAt);
  const endMs = parseInstantMs(input.endsAt);
  if (input.startsAt && startMs === null) return false;
  if (input.endsAt && endMs === null) return false;
  if (startMs !== null && now.getTime() < startMs) return false;
  if (endMs !== null && now.getTime() >= endMs) return false;
  return true;
}

function parseInstantMs(raw: string | null | undefined): number | null {
  if (raw == null || !String(raw).trim()) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

/** Content-ready + active + inside schedule → public Home may show configured banner. */
export function isHomeHighlightBannerOnAir(input: {
  isActive: boolean;
  title: string | null | undefined;
  highlightStoragePath: string | null | undefined;
  startsAt?: string | null;
  endsAt?: string | null;
  now?: Date;
}): boolean {
  const contentReady =
    input.isActive &&
    Boolean(input.title?.trim()) &&
    Boolean(input.highlightStoragePath?.trim());
  if (!contentReady) return false;
  return isWithinHeroSchedule({
    now: input.now,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
  });
}

export function resolveHeroScheduleStatus(input: {
  isActive: boolean;
  title: string | null | undefined;
  highlightStoragePath: string | null | undefined;
  startsAt?: string | null;
  endsAt?: string | null;
  now?: Date;
}): HeroScheduleStatus {
  if (!input.isActive) return "inactive";
  const contentReady =
    Boolean(input.title?.trim()) &&
    Boolean(input.highlightStoragePath?.trim());
  if (!contentReady) return "incomplete";

  const now = input.now ?? new Date();
  const startMs = parseInstantMs(input.startsAt);
  const endMs = parseInstantMs(input.endsAt);
  if (startMs !== null && now.getTime() < startMs) return "scheduled";
  if (endMs !== null && now.getTime() >= endMs) return "expired";
  return "live";
}

export function heroScheduleStatusLabel(status: HeroScheduleStatus): string {
  switch (status) {
    case "inactive":
      return "Desativado";
    case "scheduled":
      return "Agendado — ainda não entrou no ar";
    case "live":
      return "No ar — visível na Home (se completo)";
    case "expired":
      return "Expirado — fora da janela de vigência";
    case "incomplete":
      return "Incompleto — falta título ou imagem própria";
  }
}

/** Format UTC ISO → `dd/mm/aaaa - HH:mm` in America/Sao_Paulo (24h). */
export function toHeroDatetimeLocalValue(
  iso: string | null | undefined,
): string {
  if (!iso?.trim()) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const sp = new Date(ms - 3 * 60 * 60 * 1000);
  const y = sp.getUTCFullYear();
  const m = String(sp.getUTCMonth() + 1).padStart(2, "0");
  const d = String(sp.getUTCDate()).padStart(2, "0");
  const h = String(sp.getUTCHours()).padStart(2, "0");
  const min = String(sp.getUTCMinutes()).padStart(2, "0");
  return `${d}/${m}/${y} - ${h}:${min}`;
}

const BR_SCHEDULE_RE =
  /^(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2}):(\d{2})$/;

/** Split UTC ISO into `yyyy-mm-dd` + `HH:mm` wall parts (America/Sao_Paulo). */
export function toHeroDateAndTimeParts(iso: string | null | undefined): {
  date: string;
  time: string;
} {
  const display = toHeroDatetimeLocalValue(iso);
  if (!display) return { date: "", time: "" };
  const match = BR_SCHEDULE_RE.exec(display);
  if (!match) return { date: "", time: "" };
  const day = match[1];
  const month = match[2];
  const year = match[3];
  const hour = match[4];
  const minute = match[5];
  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}`,
  };
}

/**
 * Combine native `type="date"` (`yyyy-mm-dd`) + `type="time"` (`HH:mm`)
 * into America/Sao_Paulo UTC ISO via the same BR wall-time rules.
 */
export function fromHeroDateAndTimeParts(
  dateYmd: string | null | undefined,
  timeHm: string | null | undefined,
): { ok: true; value: string | null } | { ok: false; message: string } {
  const date = String(dateYmd ?? "").trim();
  const time = String(timeHm ?? "").trim();
  if (!date && !time) return { ok: true, value: null };
  if (!date || !time) {
    return {
      ok: false,
      message: "Informe data e hora, ou deixe os dois em branco.",
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return { ok: false, message: "Data/hora inválida." };
  }
  const [year, month, day] = date.split("-");
  return fromHeroDatetimeLocalValue(`${day}/${month}/${year} - ${time}`);
}

function isValidCivilDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Parse pt-BR wall time `dd/mm/aaaa - HH:mm` as America/Sao_Paulo → UTC ISO.
 * Empty → null (clear schedule bound).
 */
export function fromHeroDatetimeLocalValue(
  local: string | null | undefined,
): { ok: true; value: string | null } | { ok: false; message: string } {
  if (local == null) return { ok: true, value: null };
  const trimmed = String(local).trim();
  if (!trimmed) return { ok: true, value: null };

  const match = BR_SCHEDULE_RE.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      message: `Use o formato ${HERO_SCHEDULE_DISPLAY_FORMAT} (hora 24h).`,
    };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (!isValidCivilDate(year, month, day) || hour > 23 || minute > 59) {
    return { ok: false, message: "Data/hora inválida." };
  }

  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  const h = String(hour).padStart(2, "0");
  const min = String(minute).padStart(2, "0");
  const ms = Date.parse(
    `${y}-${m}-${d}T${h}:${min}:00${HERO_SCHEDULE_UTC_OFFSET}`,
  );
  if (!Number.isFinite(ms)) {
    return { ok: false, message: "Data/hora inválida." };
  }
  return { ok: true, value: new Date(ms).toISOString() };
}
