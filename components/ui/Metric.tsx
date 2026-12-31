import type { ReactNode } from "react";

interface MetricProps {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}

export function Metric({ label, value, note }: MetricProps) {
  return (
    <div className="metric">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      {note ? <div className="metric-note">{note}</div> : null}
    </div>
  );
}
