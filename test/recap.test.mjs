import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRecap, recapRange } from "../src/lib/recap.js";
import { answerQuestion, buildCoachFacts } from "../src/lib/coachChat.js";
import {
  buildCoachRequest,
  readCoachAnswer,
} from "../supabase/functions/_shared/coach.ts";

const now = new Date(2026, 11, 27, 11);
const at = (month, day, hour = 18) =>
  new Date(2026, month, day, hour).toISOString();
const match = (month, day, minutes = 60, avg_hr = 150) => ({
  activity_type: "badminton",
  source: "zepp",
  title: "Secret club",
  notes: "private note",
  started_at: at(month, day),
  duration_sec: minutes * 60,
  avg_hr,
});
const night = (date, sleep, resting_hr = 52) => ({
  wellness_date: date,
  sleep_total_min: sleep,
  resting_hr,
});

test("recapRange: first day of a week or month reviews the full one before", () => {
  const monday = recapRange("week", new Date(2026, 11, 28, 9));
  assert.equal(monday.start.getDate(), 21);
  assert.equal(monday.end.getDate(), 28);
  const newYear = recapRange("month", new Date(2027, 0, 1, 9));
  assert.equal(newYear.start.getMonth(), 11);
  assert.equal(newYear.prevStart.getMonth(), 10);
  // 30 March has no matching day in February
  const march = recapRange("month", new Date(2027, 2, 30, 9));
  assert.equal(march.prevEnd.getTime(), march.start.getTime());
});

test("buildRecap: tells the week in simple slides", () => {
  const recap = buildRecap({
    period: "week",
    activities: [
      match(11, 26, 70, 155),
      match(11, 21, 60, 140),
      match(11, 15, 60),
      match(11, 2, 60),
    ],
    workoutSessions: [{ started_at: at(11, 23), duration_sec: 3600 }],
    telemetry: [
      night("2026-12-22", 400, 56),
      night("2026-12-23", 440, 56),
      night("2026-12-15", 430, 52),
      night("2026-12-16", 430, 52),
    ],
    now,
  });
  const slide = (id) => recap.slides.find((s) => s.id === id);
  assert.equal(slide("count").value, "3 workouts");
  assert.match(slide("time").text, /2h 10m more than the same days last week/);
  assert.equal(slide("sports").bars[0].label, "Badminton");
  assert.equal(slide("sports").bars[0].minutes, 130);
  assert.match(slide("hardest").value, /Badminton, Saturday/);
  assert.match(slide("sleep").text, /on 1 of 2 recorded nights/);
  assert.match(slide("pulse").text, /4 higher than last week/);
  assert.ok(slide("focus").text);
  assert.match(recap.summary, /3 workouts/);
});

test("buildRecap: no comparison without history, nothing without workouts", () => {
  const recap = buildRecap({
    period: "month",
    activities: [match(11, 20)],
    now,
  });
  assert.doesNotMatch(recap.slides[1].text, /last month/);
  assert.equal(buildRecap({ period: "week", now }), null);
});

test("answerQuestion: uses only what the data shows", () => {
  const plan = { title: "Take it easy today", detail: "Walk." };
  assert.equal(answerQuestion("today", { plan }), "Take it easy today. Walk.");
  assert.match(answerQuestion("tired", { plan }), /Nothing in your watch/);
  assert.match(
    answerQuestion("tired", {
      plan,
      signals: [{ status: "watch", text: "You slept less than you need" }],
    }),
    /one likely reason:\n• You slept less/,
  );
  assert.match(answerQuestion("sleep", { plan, now }), /enough nights/);
  assert.match(
    answerQuestion("sleep", {
      plan,
      now,
      telemetry: [night("2026-12-26", 400), night("2026-12-25", 400)],
    }),
    /averaged 6h 40m.*30 minutes earlier/s,
  );
  assert.match(answerQuestion("goals", { plan }), /no goals yet/);
});

test("buildCoachFacts: leaves out names, titles and notes", () => {
  const facts = buildCoachFacts({
    profile: { display_name: "Abhav", birth_year: 2000, sex: "M" },
    plan: { title: "Rest", detail: "Walk." },
    activities: [match(11, 26, 70, 155)],
    telemetry: [night("2026-12-26", 400)],
    now,
  });
  assert.match(facts, /2026-12-26 Badminton, 70 min, average heart rate 155/);
  assert.match(facts, /sleep 400 min/);
  assert.doesNotMatch(facts, /Abhav|Secret club|private note/);
});

test("buildCoachRequest & readCoachAnswer: limits input and drops hidden thinking", () => {
  assert.throws(() => buildCoachRequest({ question: " " }), /Ask a question/);
  assert.throws(
    () => buildCoachRequest({ question: "a".repeat(501) }),
    /too long/,
  );
  const request = buildCoachRequest({
    question: "Why?",
    facts: "x",
    history: Array.from({ length: 10 }, (_, i) => ({
      role: "coach",
      text: `${i}`,
    })),
  });
  assert.equal(request.contents.length, 9);
  assert.equal(request.contents.at(-1).parts[0].text, "Why?");
  assert.equal(
    readCoachAnswer({
      candidates: [
        {
          content: {
            parts: [{ text: "hmm", thought: true }, { text: "Rest." }],
          },
        },
      ],
    }),
    "Rest.",
  );
  assert.throws(() => readCoachAnswer({}), /no answer/);
});
