import { BaseService } from '@zeppos/zml/base-service'
import { HeartRate, Sleep, Step, Battery, Workout } from '@zos/sensor'
import { set as setAlarm, cancel as cancelAlarm, REPEAT_ONCE } from '@zos/alarm'
import { localStorage } from '@zos/storage'
import { exit } from '@zos/app-service'

const ALARM_KEY = 'fitnessos_sync_alarm_id'
const SYNC_INTERVAL_SEC = 2 * 60 * 60 // Every 2 hours

function safeCall(fn, fallback = null) {
  try {
    const val = fn()
    return val === undefined ? fallback : val
  } catch {
    return fallback
  }
}

export function collectTelemetrySnapshot() {
  const hr = new HeartRate()
  const sleep = new Sleep()
  const step = new Step()
  const battery = new Battery()
  const workout = new Workout()

  const sleepInfo = safeCall(() => sleep.getInfo?.() || sleep.getBasicInfo?.(), null)
  const workoutStatus = safeCall(() => workout.getStatus?.(), null)

  return {
    device: 'Amazfit T-Rex 3',
    recorded_at: new Date().toISOString(),
    battery_pct: safeCall(() => battery.getCurrent(), null),
    hr_current: safeCall(() => hr.getLast() || hr.getCurrent(), null),
    resting_hr: safeCall(() => hr.getResting?.(), null),
    sleep_score: sleepInfo?.score ?? null,
    sleep_total_min: sleepInfo?.totalTime ?? safeCall(() => sleep.getTotalTime?.(), null),
    sleep_deep_min: sleepInfo?.deepTime ?? sleepInfo?.deepMin ?? null,
    steps: safeCall(() => step.getCurrent(), null),
    vo2_max: workoutStatus?.vo2Max ?? null,
    training_load: workoutStatus?.trainingLoad ?? null,
    recovery_hours: workoutStatus?.fullRecoveryTime ?? null,
  }
}

export function scheduleNextSync() {
  const prevId = localStorage.getItem(ALARM_KEY)
  if (prevId) {
    safeCall(() => cancelAlarm(Number(prevId)))
  }
  const alarmId = safeCall(() =>
    setAlarm({
      url: 'app-service/sync',
      delay: SYNC_INTERVAL_SEC,
      repeat_type: REPEAT_ONCE,
    }),
  )
  if (alarmId != null) {
    localStorage.setItem(ALARM_KEY, String(alarmId))
  }
  return alarmId
}

AppService(
  BaseService({
    onInit() {
      const payload = collectTelemetrySnapshot()
      this.request({
        method: 'SYNC_TELEMETRY',
        params: payload,
      })
        .then((res) => {
          if (res?.ok) {
            localStorage.setItem('fitnessos_last_sync', new Date().toISOString())
          }
        })
        .catch(() => {})
        .finally(() => {
          scheduleNextSync()
          safeCall(() => exit())
        })
    },
    onDestroy() {},
  }),
)
