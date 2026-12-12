interface ProgressBarProps {
  value: number;
  label: string;
  winner?: boolean;
  thin?: boolean;
}

function ProgressBar({ value, label, winner = false, thin = false }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

  return (
    <div
      className={`vg-progress ${thin ? "vg-progress--thin" : ""}`.trim()}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 10) / 10}
    >
      <div
        className={`vg-progress-fill ${winner ? "vg-progress-fill--win" : ""}`.trim()}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export default ProgressBar;
