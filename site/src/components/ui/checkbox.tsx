import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type CheckboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  label: string;
  invalid?: boolean;
};

export function Checkbox({
  className,
  label,
  id,
  invalid,
  disabled,
  ...props
}: CheckboxProps) {
  const inputId = id ?? props.name;
  return (
    <label
      htmlFor={inputId}
      className={cn(
        "group inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <span className="relative inline-flex size-5 shrink-0">
        <input
          id={inputId}
          type="checkbox"
          disabled={disabled}
          className={cn(
            "peer size-5 appearance-none rounded-sm border border-line bg-paper-elevated transition-[border-color,background-color,box-shadow] duration-[var(--duration-fast)] checked:border-brand-green checked:bg-brand-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed",
            invalid && "border-danger focus-visible:outline-danger",
          )}
          aria-invalid={invalid || undefined}
          {...props}
        />
        <svg
          viewBox="0 0 16 16"
          className="pointer-events-none absolute inset-0 m-auto size-3.5 text-white opacity-0 peer-checked:opacity-100"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
      </span>
      <span>{label}</span>
    </label>
  );
}
