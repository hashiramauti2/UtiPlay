import type { ArcadePackReport } from '../services/arcade-api'
import { createArcadeWorkbook } from './arcade-report-excel'

self.onmessage = (event: MessageEvent<ArcadePackReport>) => {
  try {
    const bytes = new Uint8Array(createArcadeWorkbook(event.data))
    self.postMessage({ bytes: bytes.buffer }, { transfer: [bytes.buffer] })
  } catch {
    self.postMessage({ error: 'Excel belum dapat dibuat. Coba unduh kembali.' })
  }
}
