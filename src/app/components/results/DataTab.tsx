/** Data tab: JSON/CSV export, import (JSON + legacy CSV), share link, schema. */
import { useRef, useState } from 'react';
import { exportCsv, exportProfileJson, importProfileText } from '../../io/fileIO';
import { shareLink, clearDraft } from '../../io/urlState';
import { useAppStore } from '../../state/store';

export function DataTab() {
  const profile = useAppStore((s) => s.profile);
  const results = useAppStore((s) => s.results);
  const advisor = useAppStore((s) => s.advisor);
  const mode = useAppStore((s) => s.mode);
  const loadProfile = useAppStore((s) => s.loadProfile);
  const pushToast = useAppStore((s) => s.pushToast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasted, setPasted] = useState('');

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const imported = importProfileText(text, file.name);
      loadProfile(imported, `${imported.meta.name} imported from ${file.name}.`);
    } catch (err) {
      pushToast({
        title: 'Import failed',
        body: err instanceof Error ? err.message : String(err),
        variant: 'danger',
      });
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink(profile, mode));
      pushToast({ title: 'Link copied', body: 'The link opens this tool with the current data preloaded.', variant: 'success' });
    } catch {
      pushToast({ title: 'Could not copy', body: 'Your browser blocked clipboard access.', variant: 'danger' });
    }
  };

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <div className="card h-100">
          <div className="card-header fw-semibold">Save / share</div>
          <div className="card-body">
            <p className="small text-secondary">
              Nothing you enter is stored on any server. Save your work as a file, or copy a link that
              carries the data inside it.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => exportProfileJson(profile)}>
                Export JSON profile
              </button>
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => exportCsv(profile, results, advisor)}>
                Export CSV (data + results)
              </button>
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={copyLink}>
                Copy shareable link
              </button>
            </div>
            <p className="small text-secondary mt-3 mb-0">
              JSON is the canonical format and re-imports losslessly. The published data contract for
              system integrations is at{' '}
              <a href="schema/community-profile.v1.schema.json" target="_blank" rel="noreferrer">
                schema/community-profile.v1.schema.json
              </a>
              .
            </p>
          </div>
        </div>
      </div>
      <div className="col-lg-6">
        <div className="card h-100">
          <div className="card-header fw-semibold">Load data</div>
          <div className="card-body">
            <p className="small text-secondary">
              Load a JSON profile saved from this tool, or a CSV exported from the original water pricing
              calculator (it is converted automatically).
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.csv"
              className="form-control form-control-sm mb-3"
              aria-label="Import profile file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = '';
              }}
            />
            <label className="form-label small" htmlFor="pasteProfile">
              Or paste profile JSON:
            </label>
            <textarea
              id="pasteProfile"
              className="form-control form-control-sm mb-2"
              rows={4}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              disabled={pasted.trim() === ''}
              onClick={() => {
                try {
                  const imported = importProfileText(pasted, 'pasted.json');
                  loadProfile(imported, `${imported.meta.name} loaded from pasted JSON.`);
                  setPasted('');
                } catch (err) {
                  pushToast({ title: 'Import failed', body: err instanceof Error ? err.message : String(err), variant: 'danger' });
                }
              }}
            >
              Load pasted JSON
            </button>
            <hr />
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => {
                clearDraft();
                pushToast({ title: 'Draft cleared', body: 'The autosaved draft in this browser was removed.', variant: 'info' });
              }}
            >
              Clear autosaved draft
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
