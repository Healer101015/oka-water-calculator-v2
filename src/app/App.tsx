/** App shell: header, dev banner, mode routing, boot, toasts, help modal. */
import { useEffect, useRef, useState } from 'react';
import { Toast, ToastContainer } from 'react-bootstrap';
import { useAppStore } from './state/store';
import { AdvancedPage } from './components/advanced/AdvancedPage';
import { Wizard } from './components/guided/Wizard';
import { HelpModal } from './components/HelpModal';
import { fetchPreset, fetchPresetManifest, type PresetEntry } from './io/presets';
import {
  buildHash,
  decodeProfileFromParam,
  fetchRemoteProfile,
  loadDraft,
  parseHash,
  saveDraft,
} from './io/urlState';

/**
 * The route present when the page loaded, captured before any hash rewriting
 * (useHashSync normalizes the hash on mount, which would drop ?profile= /
 * ?profileUrl= params before the async boot could read them).
 */
const INITIAL_ROUTE = parseHash(location.hash);

/** Loads the boot profile per the documented precedence, once. */
function useBoot(presets: PresetEntry[]) {
  const booted = useRef(false);
  const loadProfile = useAppStore((s) => s.loadProfile);
  const setMode = useAppStore((s) => s.setMode);
  const setWizardStep = useAppStore((s) => s.setWizardStep);
  const pushToast = useAppStore((s) => s.pushToast);

  useEffect(() => {
    if (booted.current || presets.length === 0) return;
    booted.current = true;
    const route = INITIAL_ROUTE;
    setMode(route.mode);
    setWizardStep(route.wizardStep);

    void (async () => {
      if (route.profileParam) {
        const fromParam = decodeProfileFromParam(route.profileParam);
        if (fromParam) {
          loadProfile(fromParam, `${fromParam.meta.name} loaded from the link.`);
          return;
        }
        pushToast({ title: 'Link data invalid', body: 'The profile in this link could not be read; starting with defaults.', variant: 'danger' });
      }
      if (route.profileUrlParam) {
        const remote = await fetchRemoteProfile(decodeURIComponent(route.profileUrlParam));
        if (remote) {
          loadProfile(remote, `${remote.meta.name} loaded from the connected system.`);
          return;
        }
        pushToast({ title: 'Could not load profile', body: 'The linked profile URL did not return a valid Community Profile.', variant: 'danger' });
      }
      const draft = loadDraft();
      if (draft) {
        loadProfile(draft);
        pushToast({ title: 'Draft restored', body: `Continuing where you left off with ${draft.meta.name}.`, variant: 'info' });
        return;
      }
      const ada = presets.find((p) => p.id === 'ada_default') ?? presets[0];
      try {
        loadProfile(await fetchPreset(ada));
      } catch {
        // Keep the built-in fallback profile.
      }
    })();
  }, [presets, loadProfile, setMode, setWizardStep, pushToast]);
}

/** Keeps the hash in sync with mode/step, and reacts to back/forward. */
function useHashSync() {
  const mode = useAppStore((s) => s.mode);
  const wizardStep = useAppStore((s) => s.wizardStep);
  const setMode = useAppStore((s) => s.setMode);
  const setWizardStep = useAppStore((s) => s.setWizardStep);

  useEffect(() => {
    const target = buildHash(mode, wizardStep);
    if (!location.hash.startsWith(target)) history.replaceState(null, '', target);
  }, [mode, wizardStep]);

  useEffect(() => {
    const onHash = () => {
      const route = parseHash(location.hash);
      setMode(route.mode);
      setWizardStep(route.wizardStep);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [setMode, setWizardStep]);
}

/** Debounced autosave of the profile as a browser draft. */
function useDraftAutosave() {
  const profile = useAppStore((s) => s.profile);
  useEffect(() => {
    const t = setTimeout(() => saveDraft(profile), 800);
    return () => clearTimeout(t);
  }, [profile]);
}

function Header({ presets }: { presets: PresetEntry[] }) {
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);
  const showMath = useAppStore((s) => s.showMath);
  const setShowMath = useAppStore((s) => s.setShowMath);
  const setHelpOpen = useAppStore((s) => s.setHelpOpen);
  const loadProfile = useAppStore((s) => s.loadProfile);
  const pushToast = useAppStore((s) => s.pushToast);
  const communityName = useAppStore((s) => s.profile.meta.name);

  return (
    <header className="navbar navbar-expand-lg bg-primary-subtle sticky-top border-bottom py-2">
      <div className="container-fluid flex-wrap gap-2">
        <span className="navbar-brand mb-0 h1 d-flex align-items-center gap-2">
          <span aria-hidden="true">💧</span>
          <span>
            Oka' Water Rate Planner <span className="badge text-bg-secondary align-middle">v2 beta</span>
            <small className="d-none d-lg-inline text-secondary ms-2 fw-normal">{communityName}</small>
          </span>
        </span>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <select
            className="form-select form-select-sm w-auto"
            aria-label="Load a sample community"
            defaultValue=""
            onChange={async (e) => {
              const entry = presets.find((p) => p.id === e.target.value);
              e.target.value = '';
              if (!entry) return;
              try {
                loadProfile(await fetchPreset(entry), `Loaded sample: ${entry.name}.`);
              } catch {
                pushToast({ title: 'Load failed', body: `Could not load ${entry.name}.`, variant: 'danger' });
              }
            }}
          >
            <option value="" disabled>
              Load sample community…
            </option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <div className="btn-group btn-group-sm" role="group" aria-label="Mode">
            <button
              type="button"
              className={`btn ${mode === 'guided' ? 'btn-primary' : 'btn-outline-primary'}`}
              aria-pressed={mode === 'guided'}
              onClick={() => setMode('guided')}
            >
              Guided
            </button>
            <button
              type="button"
              className={`btn ${mode === 'advanced' ? 'btn-primary' : 'btn-outline-primary'}`}
              aria-pressed={mode === 'advanced'}
              onClick={() => setMode('advanced')}
            >
              Advanced
            </button>
          </div>
          <button
            type="button"
            className={`btn btn-sm ${showMath ? 'btn-info' : 'btn-outline-info'}`}
            aria-pressed={showMath}
            onClick={() => setShowMath(!showMath)}
          >
            Show Math
          </button>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setHelpOpen(true)}>
            Help
          </button>
        </div>
      </div>
    </header>
  );
}

function Toasts() {
  const toasts = useAppStore((s) => s.toasts);
  const dismiss = useAppStore((s) => s.dismissToast);
  return (
    <ToastContainer position="bottom-end" className="p-3" style={{ zIndex: 1080 }}>
      {toasts.map((t) => (
        <Toast key={t.id} bg={t.variant === 'danger' ? 'danger' : undefined} onClose={() => dismiss(t.id)} delay={5000} autohide>
          <Toast.Header>
            <strong className="me-auto">{t.title}</strong>
          </Toast.Header>
          <Toast.Body className={t.variant === 'danger' ? 'text-white' : ''} role="status">
            {t.body}
          </Toast.Body>
        </Toast>
      ))}
    </ToastContainer>
  );
}

export default function App() {
  const mode = useAppStore((s) => s.mode);
  const [presets, setPresets] = useState<PresetEntry[]>([]);

  useEffect(() => {
    fetchPresetManifest()
      .then(setPresets)
      .catch(() => setPresets([{ id: 'fallback', name: 'Built-in example', file: '' }]));
  }, []);

  useBoot(presets);
  useHashSync();
  useDraftAutosave();

  return (
    <>
      <a className="visually-hidden-focusable position-absolute top-0 start-0 p-2 bg-white" href="#main">
        Skip to content
      </a>
      <Header presets={presets.filter((p) => p.file !== '')} />
      <div className="alert alert-danger rounded-0 py-2 mb-0 text-center" role="alert">
        <strong>Development version.</strong> Calculations are being validated — do not use for official
        rate setting or grant applications yet.
      </div>
      <main id="main" className="container-fluid py-3">
        {mode === 'guided' ? (
          <div className="container" style={{ maxWidth: 1100 }}>
            <Wizard />
          </div>
        ) : (
          <AdvancedPage />
        )}
      </main>
      <footer className="text-center text-secondary small py-3 border-top">
        Oka' Institute water rate planning tool. Estimates for education and planning — not a certified
        rate study. No data leaves your browser unless you export or share it.
      </footer>
      <HelpModal />
      <Toasts />
    </>
  );
}
