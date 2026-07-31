"use client";

import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

const MAX_TX = 12;
const MAX_TY = 10;
const MAX_RX = 2;
const MAX_RY = 3;
const MAX_SCALE = 1.01;
const LERP = 0.12;

type Target = { x: number; y: number };

/**
 * Pointer-driven depth for hero media — CSS variables + rAF only.
 * Touch / reduced-motion: static. No setState on mousemove.
 */
export function InteractiveHeroMedia({
  children,
  className,
  label = "Composição gráfica do hero",
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<Target>({ x: 0, y: 0 });
  const currentRef = useRef<Target>({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  const applyVars = useCallback((x: number, y: number) => {
    const el = rootRef.current;
    if (!el) return;
    const tx = x * MAX_TX;
    const ty = y * MAX_TY;
    const ry = x * MAX_RY;
    const rx = -y * MAX_RX;
    const intensity = (Math.abs(x) + Math.abs(y)) / 2;
    const scale = 1 + intensity * (MAX_SCALE - 1);
    el.style.setProperty("--hero-tx", `${tx.toFixed(2)}px`);
    el.style.setProperty("--hero-ty", `${ty.toFixed(2)}px`);
    el.style.setProperty("--hero-rx", `${rx.toFixed(3)}deg`);
    el.style.setProperty("--hero-ry", `${ry.toFixed(3)}deg`);
    el.style.setProperty("--hero-scale", scale.toFixed(4));
    el.style.setProperty("--hero-parallax-x", `${(tx * 0.4).toFixed(2)}px`);
    el.style.setProperty("--hero-parallax-y", `${(ty * 0.4).toFixed(2)}px`);
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current != null) return;

    const step = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
      cur.x += (tgt.x - cur.x) * LERP;
      cur.y += (tgt.y - cur.y) * LERP;
      applyVars(cur.x, cur.y);

      const settled =
        Math.abs(tgt.x - cur.x) < 0.001 && Math.abs(tgt.y - cur.y) < 0.001;
      if (!settled || activeRef.current) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, [applyVars]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const fine = window.matchMedia("(pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const canTrack = () => fine.matches && !reduce.matches;

    const onMove = (e: PointerEvent) => {
      if (!canTrack()) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      };
      activeRef.current = true;
      ensureLoop();
    };

    const onLeave = () => {
      targetRef.current = { x: 0, y: 0 };
      activeRef.current = false;
      ensureLoop();
    };

    const disable = () => {
      targetRef.current = { x: 0, y: 0 };
      currentRef.current = { x: 0, y: 0 };
      activeRef.current = false;
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      applyVars(0, 0);
    };

    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    fine.addEventListener("change", disable);
    reduce.addEventListener("change", disable);

    if (!canTrack()) disable();
    else applyVars(0, 0);

    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      fine.removeEventListener("change", disable);
      reduce.removeEventListener("change", disable);
      disable();
    };
  }, [applyVars, ensureLoop]);

  const style = {
    "--hero-tx": "0px",
    "--hero-ty": "0px",
    "--hero-rx": "0deg",
    "--hero-ry": "0deg",
    "--hero-scale": "1",
    "--hero-parallax-x": "0px",
    "--hero-parallax-y": "0px",
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      data-media-slot="home-hero"
      data-media-state="graphic"
      data-testid="hero-media-stage"
      role="img"
      aria-label={label}
      className={cn("hero-media-stage", className)}
      style={style}
    >
      <div className="hero-media-transform">{children}</div>
    </div>
  );
}
