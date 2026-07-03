/**
 * Chart wrapper: title, fixed-height canvas region, and a visually-hidden
 * data table twin so every chart is readable without color or vision.
 */
import type { ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  children: ReactNode;
  /** Table twin: header row + data rows (same data array that feeds the chart). */
  tableHeader: string[];
  tableRows: Array<Array<string | number>>;
  height?: number;
  subtitle?: string;
}

export function ChartCard({ title, children, tableHeader, tableRows, height = 260, subtitle }: ChartCardProps) {
  return (
    <figure className="mb-0">
      <figcaption className="fw-semibold small mb-1">
        {title}
        {subtitle && <span className="text-secondary fw-normal ms-2">{subtitle}</span>}
      </figcaption>
      <div style={{ height, position: 'relative' }} aria-hidden="true">
        {children}
      </div>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            {tableHeader.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableRows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
