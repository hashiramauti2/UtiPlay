import type { ArcadePackReport } from '../services/arcade-api'
import { FLOW_LABELS } from '../games/arcade/content'
import { formatActiveTime } from '../games/arcade/ranking-time'
import { createWorkbook, dateCell, type WorkbookSheet } from './report-workbook'
import { reportDate } from './tournament-report-model'

const STATUS_LABELS: Record<string, string> = {
  finished: 'Selesai',
  ongoing: 'Belum selesai',
  expired: 'Kedaluwarsa',
}

const SOURCE_LABELS: Record<string, string> = {
  uticlass: 'UtiClass',
  utiverse: 'Utiverse',
  google: 'Google',
  other: 'Lainnya',
}

export function createArcadeWorkbook(report: ArcadePackReport, exportedAt = new Date()): Uint8Array {
  const versionLabel = report.filters.version != null ? `Versi ${report.filters.version}` : 'Semua versi'
  const classLabel = report.filters.class_name === '__none__' ? 'Tanpa kelas' : report.filters.class_name || 'Semua kelas'
  const subtitle = `${report.pack.subject} · ${versionLabel} · ${classLabel} · Diekspor ${reportDate(exportedAt.toISOString())}`

  const sheets: WorkbookSheet[] = [
    {
      name: 'Ringkasan',
      headers: ['Keterangan', 'Hasil'],
      widths: [34, 96],
      filter: false,
      rows: [
        ['Paket Arcade', report.pack.title],
        ['Mata pelajaran', report.pack.subject],
        ['Pemilik paket', report.pack.owner_name],
        ['Filter versi', versionLabel],
        ['Filter kelas', classLabel],
        ['Waktu ekspor (WITA)', dateCell(exportedAt.getTime())],
        ['Siswa bermain', report.summary.students_count],
        ['Siswa minimal 1x selesai', report.summary.students_finished_count],
        ['Total percobaan (main)', report.summary.total_runs],
        ['Putaran selesai', report.summary.finished_runs],
        ['Putaran belum selesai', report.summary.ongoing_runs],
        ['Putaran kedaluwarsa', report.summary.expired_runs],
        ['Rata-rata percobaan per siswa', report.summary.avg_runs_per_student],
        ['Skor terbaik', report.summary.top_score ?? '—'],
        ['Rata-rata skor terbaik', report.summary.avg_best_score ?? '—'],
        ['Catatan penilaian', 'Total bermain menghitung semua putaran tercatat (selesai, belum selesai, dan kedaluwarsa). Skor awal, skor akhir, dan rata-rata skor dihitung dari putaran selesai.'],
      ],
    },
    {
      name: 'Rekap Siswa',
      headers: [
        'Peringkat paket',
        'Nama siswa',
        'Kelas',
        'Sumber akun',
        'Total bermain',
        'Selesai',
        'Belum selesai',
        'Kedaluwarsa',
        'Skor terbaik',
        'Waktu aktif terbaik',
        'Skor pertama',
        'Skor terakhir',
        'Rata-rata skor',
        'Pertama main (WITA)',
        'Terakhir main (WITA)',
      ],
      widths: [15, 28, 18, 14, 14, 12, 14, 14, 14, 18, 14, 14, 15, 24, 24],
      freezeColumns: 3,
      rows: report.students.map((student) => [
        student.rank ?? null,
        student.name,
        student.class_name ?? 'Tanpa kelas',
        SOURCE_LABELS[student.account_source] ?? student.account_source,
        student.total_runs,
        student.finished_runs,
        student.ongoing_runs,
        student.expired_runs,
        student.best_score ?? null,
        student.best_active_ms != null ? formatActiveTime(student.best_active_ms, true) : '—',
        student.first_score ?? null,
        student.latest_score ?? null,
        student.avg_score ?? null,
        dateCell(student.first_played_at),
        dateCell(student.last_played_at),
      ]),
    },
    {
      name: 'Semua Riwayat Main',
      headers: [
        'Waktu mulai (WITA)',
        'Waktu selesai (WITA)',
        'Nama siswa',
        'Kelas',
        'Percobaan ke',
        'Total percobaan siswa',
        'Versi',
        'Mode',
        'Status',
        'Skor',
        'Waktu aktif',
        'Soal tuntas',
        'Belum tepat',
        'Waktu habis',
        'Total soal',
      ],
      widths: [24, 24, 28, 18, 14, 18, 10, 16, 16, 12, 16, 13, 13, 13, 12],
      freezeColumns: 4,
      rows: report.runs.map((run) => [
        dateCell(run.created_at),
        run.finished_at ? dateCell(run.finished_at) : '',
        run.student_name,
        run.class_name ?? 'Tanpa kelas',
        run.attempt_number,
        run.attempts_total,
        run.version,
        FLOW_LABELS[run.mode] ?? run.mode,
        STATUS_LABELS[run.status] ?? run.status,
        run.score,
        run.active_ms != null ? formatActiveTime(run.active_ms, true) : '—',
        run.completed_questions,
        run.incorrect_questions,
        run.timed_out_questions,
        run.questions_count,
      ]),
    },
  ]

  return createWorkbook(sheets, report.pack.title, subtitle)
}
