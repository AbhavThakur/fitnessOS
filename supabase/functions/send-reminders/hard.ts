/** Whether a session was a hard one. Shared by the app and the reminder function. */

export type Session = {
  activity_type?: string;
  started_at?: string;
  duration_sec?: number;
  avg_hr?: number | null;
  peak_hr?: number | null;
  effort?: number | null;
};

// Minutes, weighted by how far the heart rate was above rest
const work = (a: Session) =>
  ((Number(a.duration_sec) || 0) / 60) *
  Math.max(0, (Number(a.avg_hr) || 0) - 60);

/** Hard means clearly more than this person's usual session of the same sport. */
export function isHardSession(activity: Session, history: Session[] = []) {
  if (
    activity.activity_type === "trekking" &&
    (activity.duration_sec || 0) >= 7200
  )
    return true;
  if ((activity.effort || 0) >= 4) return true;

  const start = Date.parse(activity.started_at || "");
  const usual = history
    .filter(
      (a) =>
        a.activity_type === activity.activity_type &&
        a.avg_hr &&
        (a.duration_sec || 0) >= 1200 &&
        Date.parse(a.started_at || "") < start,
    )
    .sort(
      (a, b) => Date.parse(b.started_at || "") - Date.parse(a.started_at || ""),
    )
    .slice(0, 10)
    .map(work)
    .sort((a, b) => a - b);
  // Without enough history, only a very high heart rate says anything
  if (usual.length < 4 || !activity.avg_hr)
    return (activity.peak_hr || 0) >= 168;
  const middle =
    (usual[Math.floor((usual.length - 1) / 2)] +
      usual[Math.ceil((usual.length - 1) / 2)]) /
    2;
  return activity.avg_hr >= 120 && work(activity) >= middle * 1.3;
}
