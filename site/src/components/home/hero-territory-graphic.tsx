import { cn } from "@/lib/cn";

/**
 * Editorial territory fallback for home hero — finished graphic, not a placeholder.
 * Abstract relief + topo lines + technical grid. No CoffeeTech assets.
 */
export function HeroTerritoryGraphic({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("hero-territory absolute inset-0 overflow-hidden", className)}
    >
      <div className="hero-territory__glow" />
      <div className="hero-territory__grid" />
      <svg
        className="hero-territory__relief h-full w-full"
        viewBox="0 0 640 520"
        width="100%"
        height="100%"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <path
          className="hero-territory__land"
          d="M0 360C80 300 140 280 220 300C300 320 340 260 420 240C500 220 560 250 640 210V520H0V360Z"
        />
        <path
          className="hero-territory__ridge"
          d="M0 300C90 250 160 240 240 270C330 305 370 230 460 210C540 192 590 220 640 180"
          strokeWidth="1.5"
        />
        <path
          className="hero-territory__ridge hero-territory__ridge--soft"
          d="M0 340C100 295 170 285 250 310C340 340 390 280 480 265C555 252 600 275 640 245"
          strokeWidth="1"
        />
        <path
          className="hero-territory__accent"
          d="M80 400C180 360 260 370 340 390C430 415 500 360 580 350"
          strokeWidth="2"
        />
        <circle className="hero-territory__mark" cx="470" cy="200" r="46" />
        <circle className="hero-territory__mark-core" cx="470" cy="200" r="14" />
      </svg>
      <div className="hero-territory__parallax" />
    </div>
  );
}
