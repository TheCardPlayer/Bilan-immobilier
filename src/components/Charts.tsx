import type { Trimestre } from '../model';
import { fmtEuro } from '../format';

export interface Slice {
  label: string;
  value: number;
  color: string;
}

export function PieChart({ data }: { data: Slice[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total <= 0) return <p className="chart-empty">Aucun coût à afficher.</p>;
  const r = 60;
  const c = 2 * Math.PI * r;
  let start = 0;
  return (
    <div className="pie">
      <svg viewBox="0 0 160 160" width={160} height={160}>
        <g transform="rotate(-90 80 80)">
          {data.map((d, i) => {
            const frac = d.value / total;
            const dash = `${frac * c} ${c}`;
            const offset = -start * c;
            start += frac;
            return (
              <circle
                key={i}
                cx="80"
                cy="80"
                r={r}
                fill="none"
                stroke={d.color}
                strokeWidth="28"
                strokeDasharray={dash}
                strokeDashoffset={offset}
              />
            );
          })}
        </g>
      </svg>
      <ul className="pie-legend">
        {data.map((d, i) => (
          <li key={i}>
            <span className="legend-dot" style={{ background: d.color }} />
            <span className="legend-label">{d.label}</span>
            <span className="legend-value">{fmtEuro(d.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const BAR_W = 26;
const GAP = 10;
const CHART_H = 180;

export function CashflowChart({ trimestres }: { trimestres: Trimestre[] }) {
  const n = trimestres.length;
  if (n === 0) return <p className="chart-empty">Aucun trimestre à afficher.</p>;
  const max = Math.max(
    ...trimestres.map((t) => Math.max(t.recettes, t.couts)),
    1,
  );
  const width = n * (BAR_W + GAP) + GAP;
  const mid = CHART_H / 2;
  const scale = (v: number) => (v / max) * (mid - 14);
  return (
    <div className="bars-scroll">
      <svg
        viewBox={`0 0 ${width} ${CHART_H + 22}`}
        width={Math.max(width, 320)}
        height={CHART_H + 22}
        className="bars"
      >
        <line x1="0" y1={mid} x2={width} y2={mid} stroke="#cbd5e1" strokeWidth="1" />
        {trimestres.map((t, i) => {
          const x = GAP + i * (BAR_W + GAP);
          const hRec = scale(t.recettes);
          const hCout = scale(t.couts);
          return (
            <g key={i}>
              <rect x={x} y={mid - hRec} width={BAR_W} height={hRec} fill="#16a34a" rx="2" />
              <rect x={x} y={mid} width={BAR_W} height={hCout} fill="#dc2626" rx="2" />
              <text x={x + BAR_W / 2} y={CHART_H + 14} textAnchor="middle" fontSize="10" fill="#64748b">
                T{i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="bars-legend">
        <span>
          <span className="legend-dot" style={{ background: '#16a34a' }} /> Recettes
        </span>
        <span>
          <span className="legend-dot" style={{ background: '#dc2626' }} /> Coûts (frais financiers inclus)
        </span>
      </div>
    </div>
  );
}
