"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  DEMO_CONTACT_NOTICE,
  DEMO_PORTFOLIO,
  isDemoBlockedHref,
  requestDemoContactNotice,
  subscribeDemoContactNotice,
} from "@/lib/demo-portfolio";

/** Single shared dialog — mount once in the root layout. */
export function DemoContactNoticeHost() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => subscribeDemoContactNotice(() => setOpen(true)), []);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      queueMicrotask(() => closeRef.current?.focus());
    }
    if (!open && el.open) el.close();
  }, [open]);

  const handleClose = useCallback(() => setOpen(false), []);

  if (!DEMO_PORTFOLIO) return null;

  return (
    <dialog
      ref={dialogRef}
      className="fixed inset-0 m-auto max-h-[min(100dvh-2rem,36rem)] w-[min(100%-2rem,28rem)] overflow-y-auto rounded-lg border border-line bg-paper-elevated p-0 text-ink shadow-md open:flex open:flex-col backdrop:bg-ink/40"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-2">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {DEMO_CONTACT_NOTICE.title}
          </h2>
          <p id={descId} className="text-sm text-ink-muted">
            {DEMO_CONTACT_NOTICE.body}
          </p>
        </div>
        <div className="flex justify-end">
          <Button
            ref={closeRef}
            type="button"
            variant="primary"
            className="w-full sm:w-auto"
            onClick={handleClose}
          >
            Entendi
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Intercept click when DEMO_PORTFOLIO and href is a blocked outbound channel.
 * Returns true when the navigation was blocked.
 */
export function interceptDemoOutboundClick(
  event: MouseEvent,
  href?: string | null,
): boolean {
  if (!DEMO_PORTFOLIO) return false;
  if (href != null && !isDemoBlockedHref(href) && href !== "#contato-demo") {
    return false;
  }
  event.preventDefault();
  event.stopPropagation();
  requestDemoContactNotice();
  return true;
}

type DemoSafeLinkProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  href: string;
  children: ReactNode;
};

/** Anchor that shows the demo notice instead of leaving the site. */
export function DemoSafeLink({
  href,
  children,
  className,
  onClick,
  ...rest
}: DemoSafeLinkProps) {
  const blocked = DEMO_PORTFOLIO && isDemoBlockedHref(href);

  if (!blocked) {
    return (
      <a href={href} className={className} onClick={onClick} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <a
      href="#contato-demo"
      role="button"
      className={cn(className)}
      onClick={(event) => {
        interceptDemoOutboundClick(event, href);
        onClick?.(event);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
