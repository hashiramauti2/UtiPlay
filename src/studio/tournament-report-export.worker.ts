import { createTournamentWorkbook } from './tournament-report-excel'
import type { TournamentHostReport } from '../services/tournament-api'

self.onmessage = (event: MessageEvent<TournamentHostReport>) => {
  try {
    const bytes = new Uint8Array(createTournamentWorkbook(event.data))
    self.postMessage({ bytes: bytes.buffer }, { transfer: [bytes.buffer] })
  } catch {
    self.postMessage({ error: 'Excel belum dapat dibuat. Coba unduh kembali.' })
  }
}
