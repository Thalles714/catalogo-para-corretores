import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { CardSkeleton } from "./card";

function StateIcon({
  kind,
  className,
}: {
  kind: "empty" | "error" | "success";
  className?: string;
}) {
  if (kind === "empty") {
    return (
      <svg
        viewBox="0 0 40 40"
        className={cn("size-10 text-ink-muted", className)}
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <rect x="6" y="10" width="28" height="22" rx="3" />
        <path d="M6 16h28M14 10V7h12v3" />
      </svg>
    );
  }
  if (kind === "error") {
    return (
      <svg
        viewBox="0 0 40 40"
        className={cn("size-10 text-danger", className)}
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      >
        <circle cx="20" cy="20" r="14" />
        <path d="M20 12v10M20 26.5v.5" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("size-10 text-success", className)}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="20" cy="20" r="14" />
      <path d="M13 20.5 18 25.5 27 15" />
    </svg>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-start gap-4 border-y border-line py-10",
        className,
      )}
    >
      <StateIcon kind="empty" />
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        {description ? (
          <p className="max-w-prose text-sm text-ink-muted">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function LoadingState({
  label = "Carregando anúncios…",
  className,
  count = 2,
}: {
  label?: string;
  className?: string;
  count?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("flex flex-col gap-3", className)}
    >
      <p className="sr-only">{label}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function ErrorState({
  title = "Algo deu errado",
  description,
  onRetry,
  action,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-4 rounded-lg border border-danger/30 bg-danger-soft px-5 py-6",
        className,
      )}
    >
      <StateIcon kind="error" />
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold text-danger">{title}</h3>
        {description ? (
          <p className="max-w-prose text-sm text-ink">{description}</p>
        ) : null}
      </div>
      {action}
      {!action && onRetry ? (
        <Button type="button" variant="danger" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      ) : null}
    </div>
  );
}

export function SuccessState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-start gap-4 rounded-lg border border-success/30 bg-success-soft px-5 py-6",
        className,
      )}
    >
      <StateIcon kind="success" />
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold text-success">{title}</h3>
        {description ? (
          <p className="max-w-prose text-sm text-ink">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
