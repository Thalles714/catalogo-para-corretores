import { cn } from "@/lib/cn";

export function FieldError({
  id,
  children,
  className,
}: {
  id?: string;
  children?: string | null;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      id={id}
      role="alert"
      className={cn("mt-1.5 text-sm text-danger", className)}
    >
      {children}
    </p>
  );
}

export function FieldHelper({
  id,
  children,
  className,
}: {
  id?: string;
  children?: string | null;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p id={id} className={cn("mt-1.5 text-sm text-ink-muted", className)}>
      {children}
    </p>
  );
}

export function FieldSuccess({
  id,
  children,
  className,
}: {
  id?: string;
  children?: string | null;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      id={id}
      role="status"
      className={cn(
        "mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-success",
        className,
      )}
    >
      <svg
        viewBox="0 0 16 16"
        className="size-4 shrink-0"
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="8" cy="8" r="6.5" />
        <path d="M5 8.2 7.1 10.2 11 5.8" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  optional,
  className,
}: {
  htmlFor?: string;
  children: string;
  optional?: boolean;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("ds-label mb-1.5 block text-ink", className)}
    >
      {children}
      {optional ? (
        <span className="ml-1 font-normal text-ink-muted">(opcional)</span>
      ) : null}
    </label>
  );
}
