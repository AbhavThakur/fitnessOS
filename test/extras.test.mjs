import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { isPasswordReturn } from "../src/lib/passwordReturn.js";
import { DEFAULT_EXERCISES, withNewExercises } from "../src/data/defaults.js";
import { DEMOS } from "../src/lib/demos.js";
import { FORM_TIPS } from "../src/lib/formTips.js";

test("isPasswordReturn: only for the reset email's address", () => {
  assert.equal(
    isPasswordReturn({ hash: "#access_token=a&type=recovery" }),
    true,
  );
  assert.equal(isPasswordReturn({ search: "?reset=1" }), true);
  assert.equal(isPasswordReturn({ hash: "#/settings" }), false);
  assert.equal(
    isPasswordReturn({ hash: "#access_token=a&type=signup" }),
    false,
  );
});

test("withNewExercises: older accounts get what was added since", () => {
  const mine = [{ slug: "bench_press", name: "My bench" }];
  const all = withNewExercises(mine);
  assert.equal(all.length, DEFAULT_EXERCISES.length);
  assert.equal(all[0].name, "My bench");
  assert.ok(all.some((e) => e.slug === "chair_stand"));
  assert.deepEqual(withNewExercises([]), []);
});

test("every mistake a 3D figure can show has a plain fix", () => {
  const catalog = JSON.parse(
    fs.readFileSync(
      new URL("../src/lib/demo3d/catalog.json", import.meta.url),
      "utf8",
    ),
  );
  const missing = catalog
    .flatMap((e) => e.mistakes.map((m) => m.label))
    .filter((label) => !FORM_TIPS[label]);
  assert.deepEqual(missing, []);
});

test("every exercise has its 3D files, for a woman and a man", () => {
  const file = (path) => new URL(`../${path}`, import.meta.url);
  const catalog = JSON.parse(
    fs.readFileSync(file("src/lib/demo3d/catalog.json"), "utf8"),
  );
  for (const { slug } of DEFAULT_EXERCISES) {
    const id = DEMOS[slug];
    assert.ok(
      catalog.some((e) => e.id === id),
      slug,
    );
    for (const sex of ["female", "male"])
      assert.ok(
        fs.existsSync(file(`public/demo3d/clips/${id}-${sex}.bin`)),
        slug,
      );
  }
});
