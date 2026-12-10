import { niceMax } from "@/server/domain/analytics";

export type ChartSeries = { key: string; label: string; color: string; values: number[] };

type Props = { title: string; categories: string[]; series: ChartSeries[]; stacked?: boolean };

/**
 * Server-rendered SVG bar chart (no client JavaScript). Every number is also available as text:
 * values above the bars, the legend totals, and a screen-reader table.
 */
export function DailyBarChart({ title, categories, series, stacked = false }: Props) {
  const W = 640;
  const H = 240;
  const L = 36;
  const R = 8;
  const T = 14;
  const B = 32;
  const innerW = W - L - R;
  const innerH = H - T - B;
  const n = Math.max(categories.length, 1);

  const totalAt = (i: number) =>
    stacked ? series.reduce((s, x) => s + (x.values[i] ?? 0), 0) : Math.max(0, ...series.map((x) => x.values[i] ?? 0));
  const max = niceMax(Math.max(1, ...categories.map((_, i) => totalAt(i))));
  const y = (v: number) => T + innerH - (v / max) * innerH;
  const slot = innerW / n;
  const barW = Math.min(36, slot * 0.6);
  const ticks = [0, max / 2, max].filter((v, i, a) => Number.isInteger(v) && a.indexOf(v) === i);
  const labelEvery = Math.ceil(n / 8);
  const showValues = n <= 14;
  const titleId = `chart-${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={titleId} className="h-auto w-full">
        <title id={titleId}>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize={10} fill="var(--muted)">
              {t}
            </text>
          </g>
        ))}
        {categories.map((c, i) => {
          const x = L + slot * i + (slot - barW) / 2;
          let acc = 0;
          const total = totalAt(i);
          return (
            <g key={`${c}-${i}`}>
              {series.map((s) => {
                const v = s.values[i] ?? 0;
                if (v <= 0) return null;
                const top = y(acc + v);
                const height = y(acc) - top;
                acc += stacked ? v : 0;
                return <rect key={s.key} x={x} y={top} width={barW} height={height} fill={s.color} rx={2} />;
              })}
              {showValues && total > 0 ? (
                <text x={x + barW / 2} y={y(total) - 4} textAnchor="middle" fontSize={10} fill="var(--ink)">
                  {total}
                </text>
              ) : null}
              {i % labelEvery === 0 ? (
                <text x={x + barW / 2} y={H - 10} textAnchor="middle" fontSize={10} fill="var(--muted)">
                  {c}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      <figcaption className="mt-2">
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}: <span className="font-semibold">{s.values.reduce((a, b) => a + b, 0)}</span>
            </li>
          ))}
        </ul>
      </figcaption>

      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {series.map((s) => (
              <th key={s.key} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((c, i) => (
            <tr key={`${c}-${i}`}>
              <th scope="row">{c}</th>
              {series.map((s) => (
                <td key={s.key}>{s.values[i] ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
