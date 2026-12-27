import { test } from "node:test";
import assert from "node:assert/strict";
import { runDelete } from "../supabase/functions/delete-account/core.ts";

const deps = (log, extra = {}) => ({
  loadFitbitToken: async () => "google-token",
  revokeGoogle: async (token) => log.push(`revoke ${token}`),
  removeUser: async () => log.push("remove"),
  ...extra,
});

test("an account is only deleted after DELETE is typed", async () => {
  const log = [];
  for (const confirm of [undefined, "", "delete", true])
    await assert.rejects(runDelete({ confirm }, deps(log)), /Type DELETE/);
  assert.deepEqual(log, []);
});

test("deleting takes back Google access, then removes the account", async () => {
  const log = [];
  await runDelete({ confirm: "DELETE" }, deps(log));
  assert.deepEqual(log, ["revoke google-token", "remove"]);
});

test("an unreachable Google does not stop the deletion", async (t) => {
  t.mock.method(console, "error", () => {});
  const log = [];
  const result = await runDelete(
    { confirm: "DELETE" },
    deps(log, {
      revokeGoogle: async () => {
        throw new Error("offline");
      },
    }),
  );
  assert.deepEqual(log, ["remove"]);
  assert.equal(result.deleted, true);
});
