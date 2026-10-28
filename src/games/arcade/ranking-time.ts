export const ACCURACY_RULESET = 'arcade.competitive.v6'

export function formatActiveTime(ms: number): string {
  return (ms / 1000).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' detik'
}
