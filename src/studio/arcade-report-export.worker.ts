import type { ArcadeReportResponse } from '../services/arcade-api'
import { createArcadeWorkbook, createAssessmentWorkbook } from './arcade-report-excel'

self.onmessage = (event: MessageEvent<ArcadeReportResponse>) => {
  try {
    const bytes = new Uint8Array('config' in event.data ? createAssessmentWorkbook(event.data) : createArcadeWorkbook(event.data))
    self.postMessage({ bytes: bytes.buffer }, { transfer: [bytes.buffer] })
  } catch {
    self.postMessage({ error: 'Excel belum dapat dibuat. Coba unduh kembali.' })
  }
}
