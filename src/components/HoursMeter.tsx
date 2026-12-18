import { formatNumber } from "@/lib/domain";

export function HoursMeter({ label, since, interval }: { label: string; since: number | null; interval: number }) {
  if (since == null) {
    return (
      <div>
        <div className="row"><strong>{label}</strong><span className="spacer" /><span className="muted small">ei tietoa</span></div>
        <div className="meter"><span style={{ width: 0 }} /></div>
      </div>
    );
  }
  const ratio = since / interval;
  const cls = ratio >= 1 ? "over" : ratio >= 0.8 ? "warn" : "";
  return (
    <div>
      <div className="row">
        <strong>{label}</strong>
        <span className="spacer" />
        <span className="mono small">{formatNumber(since, 1)} / {interval} h</span>
        {ratio >= 1 && <span className="badge unbilled">Huolto erääntynyt</span>}
        {ratio >= 0.8 && ratio < 1 && <span className="badge warn">Lähestyy</span>}
      </div>
      <div className={`meter ${cls}`}><span style={{ width: `${Math.min(100, ratio * 100)}%` }} /></div>
    </div>
  );
}
