interface AppHeadingProps {
  compact?: boolean;
}

export function AppHeading({ compact = false }: AppHeadingProps) {
  return (
    <div className={compact ? "app-heading app-heading-compact" : "app-heading"}>
      <h1 className="app-title">
        <span aria-hidden="true">📊</span> UNILAG MFB Credit Intelligence System
      </h1>
      <p className="app-caption">
        Internal credit decision support • MVP build • Traditional + Behavioural
        scoring
      </p>
    </div>
  );
}
