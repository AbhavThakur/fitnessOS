import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LENGTHS,
  moveFor,
  PEAKS,
  poseAt,
  sceneAt,
  STORY_SECONDS,
  storyboard,
} from "../src/lib/story.js";

const moves = (board) => board.map((s) => s.move);

test("storyboard: the person's sports through the day, then tired, then asleep", () => {
  const board = storyboard(["badminton", "gym", "running", "yoga"]);
  assert.deepEqual(moves(board), ["lift", "run", "smash", "tired", "sleep"]);
  assert.equal(board[0].from, 0);
  assert.equal(board.at(-1).to, STORY_SECONDS);
  for (let i = 1; i < board.length; i++)
    assert.equal(board[i].from, board[i - 1].to);
  assert.equal(sceneAt(board, 0).move, "lift");
  assert.equal(sceneAt(board, STORY_SECONDS).move, "sleep");
});

test("storyboard: one sport fills the day, and unknown sports still move", () => {
  assert.deepEqual(moves(storyboard(["walking", "trekking"])), [
    "walk",
    "tired",
    "sleep",
  ]);
  assert.equal(moveFor("swimming"), "jacks");
  assert.equal(moveFor("custom_dance"), "jacks");
});

test("poseAt: limbs keep their length in every move", () => {
  const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const move of [...Object.keys(PEAKS), "tired", "sleep", "stand"])
    for (let p = 0; p < 3; p += 0.05) {
      const pose = poseAt(move, p);
      pose.legs.forEach(([knee, ankle], i) => {
        assert.ok(Math.abs(length(pose.hips[i], knee) - LENGTHS.thigh) < 0.01);
        assert.ok(Math.abs(length(knee, ankle) - LENGTHS.shin) < 0.01);
      });
      pose.arms.forEach(([elbow, hand], i) => {
        assert.ok(
          Math.abs(length(pose.shoulders[i], elbow) - LENGTHS.upper) < 0.01,
          `${move} at ${p}`,
        );
        assert.ok(Math.abs(length(elbow, hand) - LENGTHS.fore) < 0.01);
      });
    }
});
