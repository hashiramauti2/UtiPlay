import type { TournamentHostReport } from '../services/tournament-api'

export async function downloadTournamentWorkbook(report: TournamentHostReport) {
  const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
    const worker = new Worker(new URL('./tournament-report-export.worker.ts', import.meta.url), { type: 'module' })
    const finish = () => { clearTimeout(timeout); worker.terminate() }
    const timeout = setTimeout(() => { finish(); reject(new Error('Pembuatan Excel terlalu lama. Coba unduh kembali.')) }, 60000)
    worker.onmessage = (event: MessageEvent<{ bytes?: ArrayBuffer; error?: string }>) => {
      finish()
      if (event.data.bytes instanceof ArrayBuffer) resolve(event.data.bytes)
      else reject(new Error(event.data.error ?? 'File Excel belum dapat dibuat.'))
    }
    worker.onerror = () => { finish(); reject(new Error('Pembuatan Excel terhenti. Coba unduh kembali.')) }
    worker.postMessage(report)
  })
  // Windows filenames cannot contain control characters or reserved punctuation.
  // eslint-disable-next-line no-control-regex
  const filename = Array.from(report.event.title.replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').trim()).slice(0, 80).join('') || 'tournament'
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = `laporan-${filename}-r${report.result_revision}.xlsx`; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
