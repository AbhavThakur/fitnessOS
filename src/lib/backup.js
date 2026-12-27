/** Backup file format: which tables it holds and how rows go back in without overwriting anything. */

// Parents come before children so foreign keys resolve
export const BACKUP_TABLES = [
  { key: "exercises", table: "exercises", conflict: "user_id,slug" },
  { key: "routines", table: "routines", conflict: "user_id,slug" },
  { key: "workoutSessions", table: "workout_sessions", conflict: "id" },
  { key: "workoutSets", table: "workout_sets", conflict: "id" },
  { key: "activities", table: "activities", conflict: "id" },
  { key: "bodyScans", table: "body_scans", conflict: "id" },
  { key: "goals", table: "goals", conflict: "id" },
  { key: "telemetry", table: "watch_telemetry", conflict: "id" },
];

// Synced rows are matched by their source key, because a re-sync gives them a new id
const SYNC_KEYS = {
  activities: { column: "external_id", conflict: "user_id,source,external_id" },
  telemetry: { column: "wellness_date", conflict: "user_id,wellness_date" },
};

export function parseBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error("This file is not a fitnessOS backup.");
  }
  const valid =
    backup?.exportedAt &&
    BACKUP_TABLES.every(
      ({ key }) => backup[key] == null || Array.isArray(backup[key]),
    );
  if (!valid) throw new Error("This file is not a fitnessOS backup.");
  return backup;
}

/** Split one table's rows into upsert batches, owned by the signed-in user. */
export function planRestore(backup, { key, conflict }, userId) {
  const rows = (backup[key] || []).map((row) => ({ ...row, user_id: userId }));
  const sync = SYNC_KEYS[key];
  if (!sync) return [{ conflict, rows }].filter((b) => b.rows.length > 0);
  return [
    { conflict, rows: rows.filter((r) => r[sync.column] == null) },
    {
      conflict: sync.conflict,
      rows: rows.filter((r) => r[sync.column] != null),
    },
  ].filter((b) => b.rows.length > 0);
}
