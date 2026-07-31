import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

export function Input({ className, invalid, id, ...props }: InputProps) {
  return (
    <input
      id={id}
      className={cn(
        "h-11 w-full rounded-md border border-line bg-paper-elevated px-3 text-ink shadow-sm transition-[border-color,box-shadow] duration-[var(--duration-fast)] placeholder:text-ink-muted focus-visible:border-brand-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed disabled:opacity-50",
        invalid && "border-danger focus-visible:outline-danger",
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}
