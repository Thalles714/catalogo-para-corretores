"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  fromHeroDateAndTimeParts,
  toHeroDateAndTimeParts,
  toHeroDatetimeLocalValue,
} from "@/lib/listings/home-highlight-schedule";
import { cn } from "@/lib/cn";

type Props = {
  name: string;
  label: string;
  defaultIso?: string | null;
  disabled?: boolean;
  describedBy?: string;
};

const MONTHS_PT = [
  { value: "01", label: "Janeiro" },
  { value: "02", label: "Fevereiro" },
  { value: "03", label: "Março" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Maio" },
  { value: "06", label: "Junho" },
  { value: "07", label: "Julho" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
] as const;

const HOURS = Array.from({ length: 24 }, (_, i) =>
  String(i).padStart(2, "0"),
);
const MINUTES = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, "0"),
);

type PanelState = {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
};

const EMPTY_PANEL: PanelState = {
  day: "",
  month: "",
  year: "",
  hour: "",
  minute: "",
};

/**
 * Schedule field with pt-BR display and Portuguese day/month/year + 24h selects.
 * Avoids native date/time inputs (they follow the OS locale: mm/dd + AM/PM).
 */
export function HeroScheduleDateTimeField({
  name,
  label,
  defaultIso = null,
  disabled = false,
  describedBy,
}: Props) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const initialDisplay = toHeroDatetimeLocalValue(defaultIso);
  const [open, setOpen] = useState(false);
  const [display, setDisplay] = useState(initialDisplay);
  const [panel, setPanel] = useState<PanelState>(() =>
    partsToPanel(toHeroDateAndTimeParts(defaultIso)),
  );
  const [panelError, setPanelError] = useState<string | null>(null);

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    const list: string[] = [];
    for (let y = current - 1; y <= current + 5; y += 1) {
      list.push(String(y));
    }
    return list;
  }, []);

  const daysInMonth = useMemo(() => {
    const month = Number(panel.month);
    const year = Number(panel.year) || new Date().getFullYear();
    if (!month) return 31;
    return new Date(year, month, 0).getDate();
  }, [panel.month, panel.year]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setPanelError(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setPanelError(null);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const effectiveDay = useMemo(() => {
    if (!panel.day) return "";
    const dayNum = Number(panel.day);
    if (dayNum > daysInMonth) {
      return String(daysInMonth).padStart(2, "0");
    }
    return panel.day;
  }, [panel.day, daysInMonth]);

  function openPanel() {
    if (disabled) return;
    const fromDisplay = displayToPanel(display);
    setPanel(
      fromDisplay.day
        ? fromDisplay
        : partsToPanel(toHeroDateAndTimeParts(defaultIso)),
    );
    setPanelError(null);
    setOpen(true);
  }

  function patchPanel(patch: Partial<PanelState>) {
    setPanel((prev) => ({ ...prev, ...patch }));
    setPanelError(null);
  }

  function applyPanel() {
    const day = effectiveDay;
    const { month, year, hour, minute } = panel;
    const anySet = Boolean(day || month || year || hour || minute);
    const allSet = Boolean(day && month && year && hour && minute);
    if (!anySet) {
      setDisplay("");
      setPanel(EMPTY_PANEL);
      setPanelError(null);
      setOpen(false);
      return;
    }
    if (!allSet) {
      setPanelError("Preencha dia, mês, ano, hora e minuto.");
      return;
    }
    const parsed = fromHeroDateAndTimeParts(
      `${year}-${month}-${day}`,
      `${hour}:${minute}`,
    );
    if (!parsed.ok) {
      setPanelError(parsed.message);
      return;
    }
    setDisplay(toHeroDatetimeLocalValue(parsed.value));
    setPanelError(null);
    setOpen(false);
  }

  function clearPanel() {
    setPanel(EMPTY_PANEL);
    setDisplay("");
    setPanelError(null);
    setOpen(false);
  }

  const preview = (() => {
    const day = effectiveDay;
    const { month, year, hour, minute } = panel;
    if (!(day && month && year && hour && minute)) return null;
    const parsed = fromHeroDateAndTimeParts(
      `${year}-${month}-${day}`,
      `${hour}:${minute}`,
    );
    return parsed.ok ? toHeroDatetimeLocalValue(parsed.value) : null;
  })();

  const selectClass =
    "min-h-11 w-full rounded-sm border border-line bg-white px-2 text-sm text-ink disabled:opacity-60";

  return (
    <div ref={rootRef} className="relative block text-sm text-ink">
      <span className="mb-1 block text-xs font-medium text-ink-muted">
        {label}
      </span>
      <input type="hidden" name={name} value={display} />
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={panelId}
        aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : openPanel())}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-sm border border-line bg-white px-3 text-left text-sm disabled:opacity-60",
        )}
      >
        <span className="min-w-0 truncate text-ink">
          {display || "\u00a0"}
        </span>
        <span className="shrink-0 text-xs font-medium text-ink-muted">
          {open ? "Fechar" : "Escolher"}
        </span>
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={`Escolher ${label.toLowerCase()}`}
          className="absolute left-0 right-0 z-30 mt-1 rounded-sm border border-line bg-paper-elevated p-3 shadow-sm"
        >
          <div className="grid grid-cols-3 gap-2">
            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Dia
              </span>
              <select
                value={effectiveDay}
                disabled={disabled}
                onChange={(e) => patchPanel({ day: e.target.value })}
                className={selectClass}
                aria-label="Dia"
              >
                <option value="">—</option>
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const value = String(i + 1).padStart(2, "0");
                  return (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="col-span-2 block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Mês
              </span>
              <select
                value={panel.month}
                disabled={disabled}
                onChange={(e) => patchPanel({ month: e.target.value })}
                className={selectClass}
                aria-label="Mês"
              >
                <option value="">—</option>
                {MONTHS_PT.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Ano
              </span>
              <select
                value={panel.year}
                disabled={disabled}
                onChange={(e) => patchPanel({ year: e.target.value })}
                className={selectClass}
                aria-label="Ano"
              >
                <option value="">—</option>
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Hora
              </span>
              <select
                value={panel.hour}
                disabled={disabled}
                onChange={(e) => patchPanel({ hour: e.target.value })}
                className={selectClass}
                aria-label="Hora"
              >
                <option value="">—</option>
                {HOURS.map((hour) => (
                  <option key={hour} value={hour}>
                    {hour}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Minuto
              </span>
              <select
                value={panel.minute}
                disabled={disabled}
                onChange={(e) => patchPanel({ minute: e.target.value })}
                className={selectClass}
                aria-label="Minuto"
              >
                <option value="">—</option>
                {MINUTES.map((minute) => (
                  <option key={minute} value={minute}>
                    {minute}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {preview ? (
            <p className="mt-2 text-xs text-ink-muted">Selecionado: {preview}</p>
          ) : null}
          {panelError ? (
            <p className="mt-2 text-sm text-danger" role="alert">
              {panelError}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={clearPanel}
              className="inline-flex min-h-11 items-center justify-center rounded-sm border border-line px-3 text-sm font-medium text-ink disabled:opacity-60"
            >
              Limpar
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={applyPanel}
              className="inline-flex min-h-11 items-center justify-center rounded-sm bg-ink px-3 text-sm font-medium text-paper disabled:opacity-60"
            >
              Aplicar
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function partsToPanel(parts: { date: string; time: string }): PanelState {
  if (!parts.date || !parts.time) return EMPTY_PANEL;
  const [year, month, day] = parts.date.split("-");
  const [hour, minute] = parts.time.split(":");
  if (!year || !month || !day || hour == null || minute == null) {
    return EMPTY_PANEL;
  }
  return { day, month, year, hour, minute };
}

function displayToPanel(display: string): PanelState {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2}):(\d{2})$/.exec(
    display.trim(),
  );
  if (!match) return EMPTY_PANEL;
  return {
    day: match[1],
    month: match[2],
    year: match[3],
    hour: match[4],
    minute: match[5],
  };
}
