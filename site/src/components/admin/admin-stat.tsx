import { cn } from "@/lib/cn";

export function AdminStat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone?: "default" | "warn" | "ok";
}) {
  return (
    <div
      className={cn(
        "admin-glass-card flex min-h-[8.5rem] flex-col justify-center gap-3 p-8 sm:min-h-[9rem] sm:p-9",
        tone === "warn" && "border-warning/50",
        tone === "ok" && "border-success/40",
      )}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </p>
      <p className="text-3xl font-semibold tabular-nums tracking-tight text-ink sm:text-4xl">
        {value}
      </p>
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
    </div>
  );
}
