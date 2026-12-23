import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useUiStore } from '@/store/uiStore';
import { formatNumber } from '@/utils/helpers';
import { EmptyState, Skeleton } from '@/components/common/ui';
import { BarChart3 } from 'lucide-react';

/**
 * Validated categorical palette (CVD-checked), assigned in fixed order.
 * Light / dark steps are selected separately rather than auto-inverted.
 */
const SERIES_LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const SERIES_DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

export function useChartTheme() {
  const theme = useUiStore((s) => s.theme);
  const dark = theme === 'dark' || (theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return {
    dark,
    series: dark ? SERIES_DARK : SERIES_LIGHT,
    grid: dark ? '#1e293b' : '#eef0f3',
    axis: dark ? '#94a3b8' : '#64748b',
    surface: dark ? '#0f172a' : '#ffffff',
  };
}

const compact = (v) => (Math.abs(v) >= 1_000_000 ? `${formatNumber(v / 1_000_000, 1)}M` : Math.abs(v) >= 1000 ? `${formatNumber(v / 1000, 1)}k` : formatNumber(v, 0));

/** Tooltip card — text stays in text inks; a colour swatch carries identity */
function TooltipCard({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      {label !== undefined && <p className="mb-1 font-semibold text-slate-900 dark:text-white">{label}</p>}
      {payload.map((p) => (
        <div key={p.dataKey ?? p.name} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color || p.payload?.fill }} />
          <span>{p.name}</span>
          <span className="ml-auto pl-4 font-medium text-slate-900 tabular-nums dark:text-white">{format ? format(p.value) : formatNumber(p.value, 2)}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

function Frame({ loading, empty, height, children }) {
  if (loading) return <Skeleton className="w-full" style={{ height }} />;
  if (empty) return <EmptyState icon={BarChart3} title="No data for this period" className="py-10" />;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

const axisProps = (t) => ({ tick: { fill: t.axis, fontSize: 11 }, tickLine: false, axisLine: false });

/**
 * Time series. series: [{ key, label }]. Area for one series, lines for several.
 * All series share one y-axis.
 */
export function TrendChart({ data = [], series, xKey = 'label', height = 280, format, loading }) {
  const t = useChartTheme();
  const empty = !data.length || data.every((d) => series.every((s) => !d[s.key]));
  const single = series.length === 1;
  const Chart = single ? AreaChart : LineChart;
  return (
    <div className="space-y-3">
      {!single && <Legend items={series.map((s, i) => ({ label: s.label, color: t.series[s.colorIndex ?? i] }))} />}
      <Frame loading={loading} empty={empty} height={height}>
        <Chart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="rp-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={t.series[0]} stopOpacity={0.18} />
              <stop offset="100%" stopColor={t.series[0]} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey={xKey} {...axisProps(t)} minTickGap={24} />
          <YAxis {...axisProps(t)} width={48} tickFormatter={compact} />
          <Tooltip content={<TooltipCard format={format} />} cursor={{ stroke: t.axis, strokeDasharray: '3 3' }} />
          {series.map((s, i) =>
            single ? (
              <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={t.series[s.colorIndex ?? 0]} strokeWidth={2} fill="url(#rp-area)" activeDot={{ r: 4, strokeWidth: 2, stroke: t.surface }} />
            ) : (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={t.series[s.colorIndex ?? i]} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: t.surface }} />
            ),
          )}
        </Chart>
      </Frame>
    </div>
  );
}

/** Bar chart. series: [{ key, label }]; horizontal for long category names. */
export function BarsChart({ data = [], series, xKey = 'name', height = 280, format, loading, horizontal = false }) {
  const t = useChartTheme();
  const empty = !data.length;
  return (
    <div className="space-y-3">
      {series.length > 1 && <Legend items={series.map((s, i) => ({ label: s.label, color: t.series[s.colorIndex ?? i] }))} />}
      <Frame loading={loading} empty={empty} height={height}>
        <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid vertical={horizontal} horizontal={!horizontal} stroke={t.grid} />
          {horizontal ? (
            <>
              <XAxis type="number" {...axisProps(t)} tickFormatter={compact} />
              <YAxis type="category" dataKey={xKey} {...axisProps(t)} width={120} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} {...axisProps(t)} interval="preserveStartEnd" />
              <YAxis {...axisProps(t)} width={48} tickFormatter={compact} />
            </>
          )}
          <Tooltip content={<TooltipCard format={format} />} cursor={{ fill: t.dark ? 'rgba(148,163,184,0.08)' : 'rgba(100,116,139,0.06)' }} />
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={t.series[s.colorIndex ?? i]} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={36} />
          ))}
        </BarChart>
      </Frame>
    </div>
  );
}

/** Donut for part-to-whole with a small number of slices (≤ 6). Legend with values is always shown. */
export function DonutChart({ data = [], nameKey = 'name', valueKey = 'value', height = 220, format, loading }) {
  const t = useChartTheme();
  const total = data.reduce((a, d) => a + (Number(d[valueKey]) || 0), 0);
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Frame loading={loading} empty={!total} height={height}>
        <PieChart>
          <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="62%" outerRadius="92%" paddingAngle={1.5} stroke={t.surface} strokeWidth={2}>
            {data.map((_, i) => (
              <Cell key={i} fill={t.series[i % t.series.length]} />
            ))}
          </Pie>
          <Tooltip content={<TooltipCard format={format} />} />
        </PieChart>
      </Frame>
      {!loading && total > 0 && (
        <ul className="space-y-2 text-sm">
          {data.map((d, i) => (
            <li key={d[nameKey]} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: t.series[i % t.series.length] }} />
              <span className="truncate text-slate-600 dark:text-slate-300">{d[nameKey]}</span>
              <span className="ml-auto font-medium text-slate-900 tabular-nums dark:text-white">{format ? format(d[valueKey]) : formatNumber(d[valueKey])}</span>
              <span className="w-11 text-right text-xs text-slate-400 tabular-nums">{Math.round((d[valueKey] / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
