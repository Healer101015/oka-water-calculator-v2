/**
 * Community Profile version migrations. Profiles are validated against the
 * final schema after the chain runs; v1 is current so the chain is identity,
 * but the plumbing exists so v2 later is a one-function addition.
 */
import { CommunityProfileSchema, type CommunityProfile } from '../schema/profile';

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/** Keyed by the version the migration upgrades FROM. */
const MIGRATIONS: Record<number, Migration> = {
  // 1: (data) => ({ ...data, schemaVersion: 2, ...changes })  // future
};

export const CURRENT_SCHEMA_VERSION = 1;

export class ProfileMigrationError extends Error {}

/** Parse and migrate arbitrary JSON data into a current CommunityProfile. */
export function migrateProfile(data: unknown): CommunityProfile {
  if (typeof data !== 'object' || data === null) {
    throw new ProfileMigrationError('Profile data must be a JSON object.');
  }
  let working = data as Record<string, unknown>;
  let version = typeof working.schemaVersion === 'number' ? working.schemaVersion : 1;
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new ProfileMigrationError(
      `Profile schemaVersion ${version} is newer than this tool supports (${CURRENT_SCHEMA_VERSION}). Update the tool.`,
    );
  }
  while (version < CURRENT_SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new ProfileMigrationError(`No migration path from schemaVersion ${version}.`);
    working = step(working);
    version = working.schemaVersion as number;
  }
  const parsed = CommunityProfileSchema.safeParse(working);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new ProfileMigrationError(
      `Profile is not valid: ${first?.path.join('.') ?? ''} ${first?.message ?? ''}`.trim(),
    );
  }
  return parsed.data;
}
