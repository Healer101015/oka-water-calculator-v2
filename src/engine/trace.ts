/**
 * Calculation tracing for Show Math mode.
 *
 * Engine functions accept an optional Tracer and emit TraceNodes describing
 * each formula with its substituted values. When tracing is off, the no-op
 * tracer makes emission free. The UI renders traces verbatim, so explanations
 * can never disagree with results.
 */
import type { TraceNode } from './schema/results';

export interface Tracer {
  readonly enabled: boolean;
  node(node: Omit<TraceNode, 'id'>): void;
  readonly nodes: TraceNode[];
}

let nextId = 0;

class CollectingTracer implements Tracer {
  readonly enabled = true;
  readonly nodes: TraceNode[] = [];
  node(node: Omit<TraceNode, 'id'>): void {
    this.nodes.push({ id: `t${nextId++}`, ...node });
  }
}

const NOOP_TRACER: Tracer = {
  enabled: false,
  nodes: [],
  node() {},
};

export function createTracer(enabled: boolean): Tracer {
  return enabled ? new CollectingTracer() : NOOP_TRACER;
}

export const noTrace: Tracer = NOOP_TRACER;
