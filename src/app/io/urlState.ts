/**
 * Hash routing + profile deep links.
 *
 * Grammar:
 *   #/guided            #/guided/step/3            #/advanced
 *   #/advanced?profile=<lz-string compressed JSON>   (full profile in the URL)
 *   #/advanced?profileUrl=<encoded https URL>        (fetch a hosted profile —
 *                                                     the Power Pages hook)
 *
 * Boot precedence: profile param > profileUrl param > localStorage draft >
 * Ada preset > built-in fallback.
 */
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { CommunityProfileSchema, type CommunityProfile } from '../../engine';
import type { Mode } from '../state/store';

const DRAFT_KEY = 'oka-water-tool:draft-profile:v1';

export interface HashRoute {
  mode: Mode;
  wizardStep: number;
  profileParam: string | null;
  profileUrlParam: string | null;
}

export function parseHash(hash: string): HashRoute {
  const cleaned = hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart ?? '');
  const mode: Mode = segments[0] === 'advanced' ? 'advanced' : 'guided';
  let wizardStep = 0;
  if (segments[1] === 'step') {
    const n = Number.parseInt(segments[2] ?? '0', 10);
    if (Number.isFinite(n) && n >= 0) wizardStep = n;
  }
  return {
    mode,
    wizardStep,
    profileParam: params.get('profile'),
    profileUrlParam: params.get('profileUrl'),
  };
}

export function buildHash(mode: Mode, wizardStep: number): string {
  if (mode === 'guided' && wizardStep > 0) return `#/guided/step/${wizardStep}`;
  return `#/${mode}`;
}

export function encodeProfileToParam(profile: CommunityProfile): string {
  return compressToEncodedURIComponent(JSON.stringify(profile));
}

export function decodeProfileFromParam(param: string): CommunityProfile | null {
  try {
    const json = decompressFromEncodedURIComponent(param);
    if (!json) return null;
    return CommunityProfileSchema.parse(JSON.parse(json));
  } catch {
    return null;
  }
}

/** Shareable link that reopens the tool with the given profile preloaded. */
export function shareLink(profile: CommunityProfile, mode: Mode): string {
  const base = `${location.origin}${location.pathname}`;
  return `${base}#/${mode}?profile=${encodeProfileToParam(profile)}`;
}

export async function fetchRemoteProfile(url: string): Promise<CommunityProfile | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return CommunityProfileSchema.parse(await res.json());
  } catch {
    return null;
  }
}

export function saveDraft(profile: CommunityProfile): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(profile));
  } catch {
    // Storage may be unavailable (private mode, iframe restrictions); drafts are best-effort.
  }
}

export function loadDraft(): CommunityProfile | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return CommunityProfileSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // best-effort
  }
}
