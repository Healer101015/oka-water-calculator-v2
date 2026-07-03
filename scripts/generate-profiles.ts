/**
 * Generate public/profiles/*.json Community Profiles from the golden fixtures
 * (which carry the old tool's preset inputs), plus the profiles manifest and
 * the published JSON Schema. Run with: npx tsx scripts/generate-profiles.ts
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { CommunityProfileSchema } from '../src/engine/schema/profile';
import { fromLegacyState, type LegacyState } from '../src/engine/migrate/fromLegacyState';

const here = dirname(fileURLToPath(import.meta.url));
const goldenDir = join(here, '..', 'fixtures', 'golden');
const outDir = join(here, '..', 'public', 'profiles');
const schemaDir = join(here, '..', 'public', 'schema');
mkdirSync(outDir, { recursive: true });
mkdirSync(schemaDir, { recursive: true });

const DISPLAY_NAMES: Record<string, string> = {
  ada_default: 'Ada, Oklahoma',
  madill: 'Madill, Oklahoma',
  tuttle: 'Tuttle, Oklahoma',
  newcastle: 'Newcastle, Oklahoma',
  ardmore: 'Ardmore, Oklahoma',
  small_rural: 'Small rural system (example)',
  medium_rural: 'Medium rural system (example)',
  large_rural: 'Large rural system (example)',
  xl_rural: 'Extra-large rural system (example)',
};

const manifest: Array<{ id: string; name: string; file: string }> = [];

for (const file of readdirSync(goldenDir).filter((f) => f.endsWith('.json'))) {
  const fixture = JSON.parse(readFileSync(join(goldenDir, file), 'utf8')) as {
    id: string;
    inputs: LegacyState;
  };
  const profile = fromLegacyState(fixture.inputs);
  profile.meta.source = 'preset';
  // New profiles use the sinking-fund default; presets keep straight-line so
  // they reproduce the old tool's published numbers exactly.
  const outFile = `${fixture.id}.json`;
  writeFileSync(join(outDir, outFile), JSON.stringify(profile, null, 2));
  manifest.push({
    id: fixture.id,
    name: DISPLAY_NAMES[fixture.id] ?? profile.meta.name,
    file: `profiles/${outFile}`,
  });
  console.log(`wrote ${outFile}`);
}

manifest.sort((a, b) => (a.id === 'ada_default' ? -1 : b.id === 'ada_default' ? 1 : a.name.localeCompare(b.name)));
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('wrote manifest.json');

// Published integration contract.
const jsonSchema = z.toJSONSchema(CommunityProfileSchema, { io: 'input' });
writeFileSync(
  join(schemaDir, 'community-profile.v1.schema.json'),
  JSON.stringify({ $id: 'https://oka-water-tool/community-profile.v1.schema.json', title: 'Oka Community Profile v1', ...jsonSchema }, null, 2),
);
console.log('wrote community-profile.v1.schema.json');
