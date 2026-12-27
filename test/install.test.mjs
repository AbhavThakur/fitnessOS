import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceKind, startSteps } from "../src/lib/install.js";

test("deviceKind: tells phones, tablets and computers apart", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605";
  assert.equal(deviceKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)"), "ios");
  assert.equal(
    deviceKind("Mozilla/5.0 (Linux; Android 15; CPH2691)"),
    "android",
  );
  assert.equal(deviceKind(mac, 0), "computer");
  assert.equal(deviceKind(mac, 5), "ios");
});

test("startSteps: asks only for what is missing", () => {
  const phone = { device: "android", installed: false, canPrompt: false };
  assert.deepEqual(startSteps({ ...phone, watchConnected: false }), [
    "install",
    "connect",
  ]);
  assert.deepEqual(startSteps({ ...phone, watchConnected: true }), ["install"]);
  assert.deepEqual(
    startSteps({ ...phone, installed: true, watchConnected: true }),
    [],
  );
  assert.deepEqual(
    startSteps({ ...phone, device: "computer", watchConnected: true }),
    [],
  );
});
