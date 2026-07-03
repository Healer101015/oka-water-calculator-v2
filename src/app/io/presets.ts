/** Sample Community Profile presets served from public/profiles/. */
import { CommunityProfileSchema, type CommunityProfile } from '../../engine';

export interface PresetEntry {
  id: string;
  name: string;
  file: string;
}

export async function fetchPresetManifest(): Promise<PresetEntry[]> {
  const res = await fetch('profiles/manifest.json');
  if (!res.ok) throw new Error(`Failed to load preset manifest (${res.status})`);
  return (await res.json()) as PresetEntry[];
}

export async function fetchPreset(entry: PresetEntry): Promise<CommunityProfile> {
  const res = await fetch(entry.file);
  if (!res.ok) throw new Error(`Failed to load preset ${entry.id} (${res.status})`);
  return CommunityProfileSchema.parse(await res.json());
}
