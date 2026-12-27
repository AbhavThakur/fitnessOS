import { test } from "node:test";
import assert from "node:assert/strict";
import { readAvatar } from "../src/lib/avatar.js";

test("readAvatar: a woman's profile gets a woman without choosing", () => {
  assert.deepEqual(readAvatar(undefined, "F"), {
    body: "woman",
    skin: "tan",
    hair: "ponytail",
    hairColour: "black",
    top: "rose",
    beard: false,
  });
  assert.equal(readAvatar(undefined, "M").body, "man");
  assert.equal(readAvatar(undefined, null).beard, true);
});

test("readAvatar: the saved choice wins over the profile", () => {
  const look = readAvatar({ body: "man", beard: false, top: "teal" }, "F");
  assert.equal(look.body, "man");
  assert.equal(look.top, "teal");
  assert.equal(look.beard, false);
});

test("readAvatar: unknown values are ignored", () => {
  const look = readAvatar(
    { body: "robot", skin: "url(x)", hair: 5, top: "gold", beard: true },
    "F",
  );
  assert.deepEqual(look, readAvatar(undefined, "F"));
});
