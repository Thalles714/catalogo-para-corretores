import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean;
};

export function Textarea({ className, invalid, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(
        "min-h-28 w-full rounded-md border border-line bg-paper-elevated px-3 py-2.5 text-ink shadow-sm transition-[border-color,box-shadow] duration-[var(--duration-fast)] placeholder:text-ink-muted focus-visible:border-brand-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed disabled:opacity-50",
        invalid && "border-danger focus-visible:outline-danger",
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}
