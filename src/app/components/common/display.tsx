/** Shared presentational components: badges, bars, cards, Show Math traces. */
import { useState, type ReactNode } from 'react';
import type { AffordabilityCategory, CostRecoveryLabel, PovertyCategory, TraceNode } from '../../../engine';
import { pct } from '../../format';
import { useAppStore } from '../../state/store';

const AFFORDABILITY_META: Record<AffordabilityCategory, { label: string; cls: string; icon: string }> = {
  affordable: { label: 'Affordable', cls: 'text-bg-success', icon: '✓' },
  moderate: { label: 'Moderate', cls: 'text-bg-warning', icon: '!' },
  burdensome: { label: 'Burdensome', cls: 'text-bg-danger', icon: '✕' },
};

const POVERTY_META: Record<PovertyCategory, { label: string; cls: string; icon: string }> = {
  affordable: { label: 'Affordable', cls: 'text-bg-success', icon: '✓' },
  moderate: { label: 'Moderate Burden', cls: 'text-bg-warning', icon: '!' },
  high: { label: 'High Burden', cls: 'text-bg-danger', icon: '✕' },
};

const RECOVERY_META: Record<CostRecoveryLabel, { label: string; cls: string }> = {
  full: { label: 'Full Cost Recovery', cls: 'text-bg-success' },
  near: { label: 'Near Cost Recovery', cls: 'text-bg-warning' },
  partial: { label: 'Partial Cost Recovery', cls: 'text-bg-warning' },
  gap: { label: 'Cost Recovery Gap', cls: 'text-bg-danger' },
};

export function AffordabilityBadge({ category }: { category: AffordabilityCategory }) {
  const meta = AFFORDABILITY_META[category];
  return (
    <span className={`badge ${meta.cls}`}>
      <span aria-hidden="true">{meta.icon} </span>
      {meta.label}
    </span>
  );
}

export function PovertyBadge({ category }: { category: PovertyCategory }) {
  const meta = POVERTY_META[category];
  return (
    <span className={`badge ${meta.cls}`}>
      <span aria-hidden="true">{meta.icon} </span>
      {meta.label}
    </span>
  );
}

export function RecoveryBadge({ label }: { label: CostRecoveryLabel }) {
  const meta = RECOVERY_META[label];
  return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
}

/** EPA affordability progress bar (display caps at 10% of MHI, like the old tool). */
export function AffordabilityBar({ fraction, threshold = 0.025 }: { fraction: number; threshold?: number }) {
  const width = Math.min((fraction / 0.1) * 100, 100);
  const cls = fraction <= 0.015 ? 'bg-success' : fraction <= threshold ? 'bg-warning' : 'bg-danger';
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label="Bill as percent of median household income"
      aria-valuenow={Number((fraction * 100).toFixed(2))}
      aria-valuemin={0}
      aria-valuemax={10}
    >
      <div className={`progress-bar ${cls}`} style={{ width: `${width}%` }}>
        {pct(fraction)}
      </div>
    </div>
  );
}

/** Revenue coverage bar (green >= 100, yellow >= 80, red below). */
export function CoverageBar({ pctValue }: { pctValue: number }) {
  const width = Math.min(pctValue, 120) / 1.2;
  const cls = pctValue >= 100 ? 'bg-success' : pctValue >= 80 ? 'bg-warning' : 'bg-danger';
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label="Revenue as percent of need"
      aria-valuenow={Number(pctValue.toFixed(1))}
      aria-valuemin={0}
      aria-valuemax={120}
    >
      <div className={`progress-bar ${cls}`} style={{ width: `${width}%` }}>
        {pctValue.toFixed(1)}%
      </div>
    </div>
  );
}

export function CollapsibleCard({
  title,
  icon,
  children,
  defaultOpen = true,
  headerExtra,
}: {
  title: string;
  icon?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  headerExtra?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card mb-3">
      <div className="card-header d-flex align-items-center justify-content-between">
        <button
          type="button"
          className="btn btn-link text-decoration-none p-0 fw-semibold text-start flex-grow-1"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {icon && <span aria-hidden="true" className="me-2">{icon}</span>}
          {title}
          <span aria-hidden="true" className="ms-2 small text-secondary">{open ? '▾' : '▸'}</span>
        </button>
        {headerExtra}
      </div>
      {open && <div className="card-body">{children}</div>}
    </div>
  );
}

function TraceNodeView({ node }: { node: TraceNode }) {
  return (
    <div className="border-start border-3 border-info ps-2 mb-2 small">
      <div className="fw-semibold">{node.label}</div>
      <code className="d-block">{node.formula}</code>
      <div className="text-secondary">
        {Object.entries(node.inputs)
          .map(([k, v]) => `${k} = ${typeof v === 'number' ? v.toLocaleString() : v}`)
          .join(' · ')}
        {' → '}
        <strong>{node.result.toLocaleString(undefined, { maximumFractionDigits: 4 })}</strong>
      </div>
      {node.children?.map((child) => <TraceNodeView key={child.id} node={child} />)}
    </div>
  );
}

/** Renders engine calculation traces when Show Math is on. */
export function ShowMath({ trace }: { trace: TraceNode[] | undefined }) {
  const showMath = useAppStore((s) => s.showMath);
  if (!showMath || !trace || trace.length === 0) return null;
  return (
    <div className="mt-2 p-2 bg-body-tertiary rounded" aria-label="Calculation details">
      {trace.map((node) => (
        <TraceNodeView key={node.id} node={node} />
      ))}
    </div>
  );
}

/** Spinner + label shown while a recomputation is pending. */
export function StaleIndicator({ stale, label = 'Recalculating…' }: { stale: boolean; label?: string }) {
  if (!stale) return null;
  return (
    <span className="text-secondary small" role="status">
      <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
      {label}
    </span>
  );
}
