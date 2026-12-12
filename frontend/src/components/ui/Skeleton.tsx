interface SkeletonProps {
  rows?: number;
  variant?: "row" | "card" | "line";
}

/** Loading placeholder with fixed dimensions (no layout shift). */
function Skeleton({ rows = 5, variant = "row" }: SkeletonProps) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="vg-sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={`vg-skeleton vg-skeleton--${variant}`} />
      ))}
    </div>
  );
}

export default Skeleton;
