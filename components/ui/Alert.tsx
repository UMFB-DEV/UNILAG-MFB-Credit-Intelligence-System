import type { ReactNode } from "react";

interface AlertProps {
  type: "success" | "error" | "warning" | "info";
  children: ReactNode;
}

const ICONS: Record<AlertProps["type"], string> = {
  success: "✓",
  error: "✕",
  warning: "!",
  info: "i",
};

export function Alert({ type, children }: AlertProps) {
  return (
    <div className={`alert alert-${type}`} role={type === "error" ? "alert" : "status"}>
      <span className="alert-icon" aria-hidden="true">
        {ICONS[type]}
      </span>
      <div className="alert-body">{children}</div>
    </div>
  );
}
