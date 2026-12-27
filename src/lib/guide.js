/** Works out what a guided workout does next. The draft stays the only record of what is done. */

const isWorking = (s) => !s.is_warmup;

/** The first set still to do, or null. `skipped` holds positions of exercises to pass over. */
export function nextStep(draft, skipped = []) {
  for (const [exIndex, exercise] of (draft?.exercises || []).entries()) {
    if (skipped.includes(exIndex)) continue;
    const setIndex = exercise.sets.findIndex((s) => !s.completed);
    if (setIndex === -1) continue;
    const set = exercise.sets[setIndex];
    return {
      exIndex,
      setIndex,
      exercise,
      reps: Math.round(Number(set.reps)) || exercise.default_reps || 10,
      weight_kg: Number(set.weight_kg) || 0,
      isWarmup: Boolean(set.is_warmup),
      setNumber: exercise.sets.slice(0, setIndex + 1).filter(isWorking).length,
      setCount: exercise.sets.filter(isWorking).length,
    };
  }
  return null;
}

const editSets = (draft, exIndex, edit) => ({
  ...draft,
  ended_at: null,
  rest_end_ms: null,
  exercises: draft.exercises.map((e, i) =>
    i === exIndex ? { ...e, sets: edit(e.sets) } : e,
  ),
});

/** Changes one set, for example { reps, weight_kg, completed }. */
export const changeSet = (draft, { exIndex, setIndex }, patch) =>
  editSets(draft, exIndex, (sets) =>
    sets.map((s, i) => (i === setIndex ? { ...s, ...patch } : s)),
  );

/** Changes this set and the later open sets of the same kind. */
export const changeOpenSets = (draft, { exIndex, setIndex, isWarmup }, patch) =>
  editSets(draft, exIndex, (sets) =>
    sets.map((s, i) =>
      i >= setIndex && !s.completed && Boolean(s.is_warmup) === isWarmup
        ? { ...s, ...patch }
        : s,
    ),
  );

/** Takes the last open set off every exercise that has more than two. */
export const easeWorkout = (draft) => ({
  ...draft,
  exercises: draft.exercises.map((e) => {
    const last = e.sets.findLastIndex((s) => isWorking(s) && !s.completed);
    return e.sets.filter(isWorking).length > 2 && last !== -1
      ? { ...e, sets: e.sets.filter((_, i) => i !== last) }
      : e;
  }),
});

const setCountOf = (draft) =>
  draft.exercises.reduce((n, e) => n + e.sets.length, 0);

export const canEase = (draft) =>
  setCountOf(easeWorkout(draft)) < setCountOf(draft);

export const amountOf = (exercise, reps) =>
  exercise.tracking_mode === "duration"
    ? `${reps} seconds`
    : `${reps} ${reps === 1 ? "rep" : "reps"}`;

/** What the voice says before a set. */
export function describeStep(step) {
  const name = step.exercise.name
    .replace(/\s*\(.*?\)/g, "")
    .replace(/\bDB\b/g, "dumbbell");
  const place = step.isWarmup
    ? "Warm-up set"
    : `Set ${step.setNumber} of ${step.setCount}`;
  const weight = step.weight_kg > 0 ? ` with ${step.weight_kg} kilos` : "";
  return `${name}. ${place}. ${amountOf(step.exercise, step.reps)}${weight}.`;
}
