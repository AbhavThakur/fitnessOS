import { test } from "node:test";
import assert from "node:assert/strict";
import { BACKUP_TABLES, parseBackup, planRestore } from "../src/lib/backup.js";

const table = (key) => BACKUP_TABLES.find((t) => t.key === key);

test("parseBackup: rejects files that are not a backup", () => {
  assert.throws(() => parseBackup("hello"), /not a fitnessOS backup/);
  assert.throws(() => parseBackup("{}"), /not a fitnessOS backup/);
  assert.throws(
    () => parseBackup('{"exportedAt":"2026-12-26","goals":{}}'),
    /not a fitnessOS backup/,
  );
  assert.equal(parseBackup('{"exportedAt":"2026-12-26"}').goals, undefined);
});

test("planRestore: rows belong to the signed-in user", () => {
  const [batch] = planRestore(
    { goals: [{ id: "g1", user_id: "someone-else" }] },
    table("goals"),
    "me",
  );
  assert.equal(batch.conflict, "id");
  assert.deepEqual(batch.rows, [{ id: "g1", user_id: "me" }]);
  assert.deepEqual(planRestore({}, table("goals"), "me"), []);
});

test("planRestore: synced and manual activities use different keys", () => {
  const batches = planRestore(
    {
      activities: [
        { id: "a", external_id: null },
        { id: "b", external_id: "icu_1" },
      ],
    },
    table("activities"),
    "me",
  );
  assert.deepEqual(
    batches.map((b) => [b.conflict, b.rows.map((r) => r.id)]),
    [
      ["id", ["a"]],
      ["user_id,source,external_id", ["b"]],
    ],
  );
});

test("BACKUP_TABLES: parents are restored before their children", () => {
  const order = BACKUP_TABLES.map((t) => t.key);
  assert.ok(order.indexOf("routines") < order.indexOf("workoutSessions"));
  assert.ok(order.indexOf("workoutSessions") < order.indexOf("workoutSets"));
});
