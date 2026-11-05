export const ACCURACY_RULESET = 'arcade.competitive.v6'

export function formatActiveTime(ms: number, withMilliseconds = false): string {
  const minutes = Math.floor(ms / 60000)
  const seconds = Math.floor(ms / 1000) % 60
  const clock = minutes + ':' + String(seconds).padStart(2, '0')
  return withMilliseconds ? clock + ',' + String(ms % 1000).padStart(3, '0') : clock
}
