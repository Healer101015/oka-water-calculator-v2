/** Progressive-disclosure block for optional wizard content. */
import { useState, type ReactNode } from 'react';

export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-3">
      <button
        type="button"
        className="btn btn-link p-0 text-decoration-none"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> {summary}
      </button>
      {open && <div className="mt-2 border-start border-2 ps-3">{children}</div>}
    </div>
  );
}
