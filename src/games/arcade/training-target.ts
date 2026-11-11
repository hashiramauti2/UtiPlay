export const ARCADE_TARGET_PERCENT = 80

/** Count fully completed questions, independently of points, speed and partial credit. */
export function arcadeTrainingTarget(completed: number, total: number) {
  const required = Math.ceil(total * ARCADE_TARGET_PERCENT / 100)
  return {
    required,
    percent: total > 0 ? Math.floor(completed * 100 / total) : 0,
    reached: total > 0 && completed >= required,
  }
}
