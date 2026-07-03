/** The tool's chart components (Chart.js via react-chartjs-2). */
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import type {
  ProjectionYear,
  RateStructure,
  ScenarioResult,
} from '../../engine';
import { money, pct } from '../format';
import { ChartCard } from './ChartCard';
import { GRID_OPTS, INK, SERIES, moneyTick, tierColor } from './theme';

// ------------------------------------------------------ revenue composition

export function RevenueDoughnut({ title, snapshot }: { title: string; snapshot: ScenarioResult }) {
  const segments: Array<{ label: string; value: number; color: string }> = [
    { label: 'Base rate', value: snapshot.revenue.base, color: SERIES.baseRate },
    { label: 'Add-on fee', value: snapshot.revenue.addon, color: SERIES.addonFee },
    ...snapshot.revenue.volumetricByTier
      .map((v, i) => ({ label: `Tier ${i + 1}`, value: v, color: tierColor(i) }))
      .filter((s) => s.value > 0),
  ].filter((s) => s.value > 0);

  return (
    <ChartCard
      title={title}
      tableHeader={['Component', 'Annual revenue']}
      tableRows={segments.map((s) => [s.label, money(s.value)])}
      height={220}
    >
      <Doughnut
        data={{
          labels: segments.map((s) => s.label),
          datasets: [
            {
              data: segments.map((s) => s.value),
              backgroundColor: segments.map((s) => s.color),
              borderColor: INK.surface,
              borderWidth: 2,
            },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right' },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const total = segments.reduce((a, s) => a + s.value, 0);
                  const v = segments[ctx.dataIndex].value;
                  return ` ${money(v)} (${((v / total) * 100).toFixed(1)}%)`;
                },
              },
            },
          },
        }}
      />
    </ChartCard>
  );
}

// ----------------------------------------------------------- bill impact bar

export function BillImpactBar({ current, whatIf }: { current: ScenarioResult; whatIf: ScenarioResult }) {
  const labels = current.billComparison.map((r) => `${r.usage.toLocaleString()} gal`);
  return (
    <ChartCard
      title="Bill impact by usage level"
      tableHeader={['Usage', 'Current bill', 'What-if bill']}
      tableRows={current.billComparison.map((r, i) => [
        labels[i],
        money(r.bill),
        money(whatIf.billComparison[i]?.bill ?? 0),
      ])}
    >
      <Bar
        data={{
          labels,
          datasets: [
            {
              label: 'Current',
              data: current.billComparison.map((r) => r.bill),
              backgroundColor: SERIES.current,
              borderRadius: 4,
              borderSkipped: 'start' as const,
            },
            {
              label: 'What-If',
              data: whatIf.billComparison.map((r) => r.bill),
              backgroundColor: SERIES.whatIf,
              borderRadius: 4,
              borderSkipped: 'start' as const,
            },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          scales: {
            y: { ticks: { callback: (v) => money(Number(v), 0) }, grid: GRID_OPTS, beginAtZero: true },
            x: { grid: { display: false } },
          },
          plugins: {
            tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${money(Number(ctx.parsed.y ?? 0))}` } },
          },
        }}
      />
    </ChartCard>
  );
}

// ----------------------------------------------------- financial projections

const LINE_STYLE = { borderWidth: 2, pointRadius: 2.5, pointHoverRadius: 6, tension: 0.15 };

export function FinancialProjectionChart({ years, title = 'Long-term financial projection' }: { years: ProjectionYear[]; title?: string }) {
  const labels = years.map((y) => `Yr ${y.yearIndex}`);
  return (
    <ChartCard
      title={title}
      tableHeader={['Year', 'Revenue', 'Revenue need', 'Reserve balance', 'Debt service']}
      tableRows={years.map((y) => [
        y.yearIndex,
        money(y.revenue, 0),
        money(y.revenueNeed, 0),
        money(y.reserves.closing, 0),
        money(y.debtService.total, 0),
      ])}
      height={300}
    >
      <Line
        data={{
          labels,
          datasets: [
            { label: 'Revenue', data: years.map((y) => y.revenue), borderColor: SERIES.revenue, backgroundColor: SERIES.revenue, ...LINE_STYLE },
            { label: 'Revenue need', data: years.map((y) => y.revenueNeed), borderColor: SERIES.revenueNeed, backgroundColor: SERIES.revenueNeed, ...LINE_STYLE },
            { label: 'Reserve balance', data: years.map((y) => y.reserves.closing), borderColor: SERIES.reserves, backgroundColor: SERIES.reserves, ...LINE_STYLE },
            { label: 'Debt service', data: years.map((y) => y.debtService.total), borderColor: SERIES.debtService, backgroundColor: SERIES.debtService, ...LINE_STYLE },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          scales: {
            y: { ticks: { callback: moneyTick }, grid: GRID_OPTS },
            x: { grid: { display: false } },
          },
          plugins: {
            tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${money(Number(ctx.parsed.y ?? 0), 0)}` } },
          },
        }}
      />
    </ChartCard>
  );
}

// ------------------------------------------------------- rate structure plan

export function RateStructureChart({ years }: { years: ProjectionYear[] }) {
  const labels = years.map((y) => `Yr ${y.yearIndex}`);
  const tierCount = Math.max(...years.map((y) => y.rates.tiers.length));
  const datasets = [
    { label: 'Base rate ($/mo)', data: years.map((y) => y.rates.baseRate), borderColor: SERIES.baseRate, backgroundColor: SERIES.baseRate, ...LINE_STYLE },
    ...Array.from({ length: tierCount }, (_, i) => ({
      label: `Tier ${i + 1} ($/kgal)`,
      data: years.map((y) => y.rates.tiers[i]?.rate ?? null),
      borderColor: tierColor(i),
      backgroundColor: tierColor(i),
      ...LINE_STYLE,
    })),
  ];
  return (
    <ChartCard
      title="Rate structure over time"
      tableHeader={['Year', 'Base rate', ...Array.from({ length: tierCount }, (_, i) => `Tier ${i + 1} rate`)]}
      tableRows={years.map((y) => [
        y.yearIndex,
        money(y.rates.baseRate),
        ...Array.from({ length: tierCount }, (_, i) => money(y.rates.tiers[i]?.rate ?? 0)),
      ])}
      height={300}
    >
      <Line
        data={{ labels, datasets }}
        options={{
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          scales: {
            y: { ticks: { callback: (v) => `$${Number(v).toFixed(2)}` }, grid: GRID_OPTS, beginAtZero: true },
            x: { grid: { display: false } },
          },
          plugins: {
            tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${money(Number(ctx.parsed.y ?? 0))}` } },
          },
        }}
      />
    </ChartCard>
  );
}

// ------------------------------------------------------- affordability lines

export function AffordabilityChart({ years, thresholdPct }: { years: ProjectionYear[]; thresholdPct: number }) {
  const labels = years.map((y) => `Yr ${y.yearIndex}`);
  return (
    <ChartCard
      title="Affordability over time"
      subtitle={`guideline: ${thresholdPct}% of MHI`}
      tableHeader={['Year', '% of MHI', '% of poverty income', 'Guideline']}
      tableRows={years.map((y) => [
        y.yearIndex,
        pct(y.affordability.pctOfMHI),
        pct(y.affordability.povertyPctOfIncome),
        `${thresholdPct}%`,
      ])}
      height={280}
    >
      <Line
        data={{
          labels,
          datasets: [
            {
              label: 'Median household (% of MHI)',
              data: years.map((y) => y.affordability.pctOfMHI * 100),
              borderColor: SERIES.current,
              backgroundColor: SERIES.current,
              ...LINE_STYLE,
            },
            {
              label: 'Poverty-level household (% of income)',
              data: years.map((y) => y.affordability.povertyPctOfIncome * 100),
              borderColor: SERIES.povertyLine,
              backgroundColor: SERIES.povertyLine,
              ...LINE_STYLE,
            },
            {
              label: `Affordability guideline (${thresholdPct}%)`,
              data: years.map(() => thresholdPct),
              borderColor: SERIES.thresholdLine,
              backgroundColor: SERIES.thresholdLine,
              borderDash: [6, 4],
              borderWidth: 2,
              pointRadius: 0,
              pointHoverRadius: 0,
            },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          scales: {
            y: { ticks: { callback: (v) => `${Number(v).toFixed(1)}%` }, grid: GRID_OPTS, beginAtZero: true },
            x: { grid: { display: false } },
          },
          plugins: {
            tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${Number(ctx.parsed.y ?? 0).toFixed(2)}%` } },
          },
        }}
      />
    </ChartCard>
  );
}

// -------------------------------------------------------- water loss impact

export function WaterLossChart({ years, waterLossPct }: { years: ProjectionYear[]; waterLossPct: number }) {
  const p = Math.min(Math.max(waterLossPct, 0), 99.9) / 100;
  const ratio = p / (1 - p);
  const labels = years.map((y) => `Yr ${y.yearIndex}`);
  const values = years.map((y) => y.revenue * ratio);
  return (
    <ChartCard
      title="Water loss financial impact"
      subtitle={`${waterLossPct}% of production lost`}
      tableHeader={['Year', 'Revenue-equivalent value of lost water']}
      tableRows={years.map((y, i) => [y.yearIndex, money(values[i], 0)])}
    >
      <Bar
        data={{
          labels,
          datasets: [
            {
              label: 'Value of lost water',
              data: values,
              backgroundColor: SERIES.revenueNeed,
              borderRadius: 4,
              borderSkipped: 'start' as const,
            },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          scales: {
            y: { ticks: { callback: moneyTick }, grid: GRID_OPTS, beginAtZero: true },
            x: { grid: { display: false } },
          },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: (ctx) => ` ${money(Number(ctx.parsed.y ?? 0), 0)}` } },
          },
        }}
      />
    </ChartCard>
  );
}

// ------------------------------------------------------- reserve sparkline

export function ReserveSparkline({ years }: { years: ProjectionYear[] }) {
  return (
    <div style={{ height: 48 }} aria-hidden="true">
      <Line
        data={{
          labels: years.map((y) => y.yearIndex),
          datasets: [
            {
              data: years.map((y) => y.reserves.closing),
              borderColor: SERIES.reserves,
              backgroundColor: SERIES.reserves,
              borderWidth: 2,
              pointRadius: 0,
              fill: false,
              tension: 0.2,
            },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          scales: { x: { display: false }, y: { display: false } },
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
        }}
      />
    </div>
  );
}

export function tiersLabel(rates: RateStructure): string {
  return rates.tiers.map((t) => `$${t.rate.toFixed(2)}${t.upTo ? ` to ${t.upTo.toLocaleString()} gal` : '+'}`).join(', ');
}
