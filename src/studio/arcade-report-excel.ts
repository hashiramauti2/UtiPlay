import type { ArcadeAssessmentReport, ArcadePackReport } from '../services/arcade-api'
import { ASSESSMENT_REVIEW_LABELS, ASSESSMENT_STATUS_LABELS, FLOW_LABELS } from '../games/arcade/content'
import { formatActiveTime } from '../games/arcade/ranking-time'
import { createWorkbook, dateCell, type WorkbookSheet } from './report-workbook'
import { reportDate } from './tournament-report-model'

const STATUS_LABELS: Record<string, string> = {
  finished: 'Selesai',
  ongoing: 'Belum selesai',
  expired: 'Kedaluwarsa',
  abandoned: 'Dihentikan',
}

const ASSESSMENT_PHASE_LABELS: Record<string, string> = {
  pending: 'Menunggu',
  ready: 'Siap dikerjakan',
  playing: 'Sedang mengerjakan',
  'round-result': 'Sedang mengerjakan',
  finished: 'Selesai',
  expired: 'Waktu habis',
  abandoned: 'Dihentikan',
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
        ['Putaran dihentikan', report.summary.abandoned_runs ?? 0],
        ['Putaran kedaluwarsa', report.summary.expired_runs],
        ['Sesi bebas kuota', report.summary.excused_runs ?? 0],
        ['Batas percobaan paket', report.pack.attempt_limit != null ? `${report.pack.attempt_limit}× per akun` : 'Tidak dibatasi'],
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
        'Dihentikan',
        'Kuota terpakai',
        'Maksimal kuota',
      ],
      widths: [15, 28, 18, 14, 14, 12, 14, 14, 14, 18, 14, 14, 15, 24, 24, 13, 15, 15],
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
        student.abandoned_runs ?? 0,
        student.used_attempts ?? student.total_runs,
        student.max_attempts ?? 'Tanpa batas',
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
        'Bebas kuota',
      ],
      widths: [24, 24, 28, 18, 14, 18, 10, 16, 16, 12, 16, 13, 13, 13, 12, 14],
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
        run.quota_excused ? 'Ya' : 'Tidak',
      ]),
    },
  ]

  return createWorkbook(sheets, report.pack.title, subtitle)
}

export function createAssessmentWorkbook(report: ArcadeAssessmentReport, exportedAt = new Date()): Uint8Array {
  const standalone = report.config.standalone_remedial === true
  const subtitle = `${standalone ? 'Remedial mandiri' : 'Asesmen'} · target ${report.config.passing_score} · Diekspor ${reportDate(exportedAt.toISOString())}`
  const sheets: WorkbookSheet[] = [
    {
      name: 'Ringkasan',
      headers: ['Keterangan', 'Hasil'],
      widths: [34, 96],
      filter: false,
      rows: [
        [standalone ? 'Paket Remedial' : 'Paket Asesmen', report.pack.title],
        ['Versi terbit', report.pack.published_version ?? '—'],
        ['Nilai ketuntasan', report.config.passing_score],
        ['Pembahasan', ASSESSMENT_REVIEW_LABELS[report.config.review]],
        ['Kelas peserta', report.config.classrooms.map((classroom) => classroom.name).join(', ')],
        ['Batas percobaan', report.pack.attempt_limit != null ? `${report.pack.attempt_limit}× per siswa` : 'Tidak dibatasi'],
        ['Jadwal buka', report.pack.opens_at ? dateCell(report.pack.opens_at) : 'Selalu terbuka'],
        ['Jadwal tutup', report.pack.closes_at ? dateCell(report.pack.closes_at) : 'Tanpa tenggat'],
        ['Waktu ekspor (WITA)', dateCell(exportedAt.getTime())],
        ['Total peserta', report.summary.participants],
        ['Belum mengerjakan', report.summary.not_started],
        ['Berjalan', report.summary.in_progress],
        ['Tuntas', report.summary.passed],
        ['Belum tuntas', report.summary.failed],
        ['Tuntas lewat remedial', report.summary.passed_remedial],
        ['Catatan penilaian', standalone ? 'Nilai ujian asal dicatat terpisah. Nilai remedial berasal dari percobaan sah terakhir.' : 'Nilai percobaan = 100 × jumlah benar ÷ jumlah soal terbit. Nilai akhir adalah rata-rata semua percobaan utama sah. Nilai remedial terpisah dari rata-rata dan Papan Rekor.'],
      ],
    },
    {
      name: 'Rekap Peserta',
      headers: standalone ? ['Nama siswa', 'Kelas', 'Status', 'Nilai ujian asal', 'Nilai remedial terakhir', 'Ketuntasan', 'Percobaan terpakai', 'Sisa percobaan', 'Aktivitas terakhir'] : [
        'Nama siswa',
        'Kelas',
        'Status',
        'Nilai akhir',
        'Nilai pertama',
        'Ketuntasan',
        'Percobaan terpakai',
        'Maksimal percobaan',
        'Sisa percobaan',
        'Susulan sampai',
        'Remedial',
        'Nilai remedial',
        'Bisa dibuka remedial',
        'Aktivitas terakhir',
      ],
      widths: standalone ? [28, 18, 23, 18, 25, 12, 20, 17, 24] : [28, 18, 20, 13, 13, 12, 17, 17, 15, 24, 18, 15, 20, 24],
      freezeColumns: 2,
      rows: report.students.map((student) => [
        student.name,
        student.class_name || 'Tanpa kelas',
        ASSESSMENT_STATUS_LABELS[student.status] ?? student.status,
        ...(standalone ? [student.external_exam_score ?? '—', student.latest_score ?? '—', student.passing_score, student.used_attempts, student.remaining_attempts ?? '—'] : [
          student.average ?? '—',
          student.first_score ?? '—',
          student.passing_score,
          student.used_attempts,
          student.max_attempts ?? 'Tanpa batas',
          student.remaining_attempts ?? 'Tanpa batas',
          student.extended_until ? dateCell(student.extended_until) : '—',
          student.remedial.assigned ? (student.remedial.attempts.length ? 'Sudah dikerjakan' : 'Ditugaskan') : 'Belum',
          student.remedial.score ?? '—',
          student.can_assign_remedial ? 'Ya' : 'Tidak',
        ]),
        student.last_activity_at ? dateCell(student.last_activity_at) : '—',
      ]),
    },
    {
      name: 'Percobaan',
      headers: ['Nama siswa', 'Kelas', 'Jenis', 'Percobaan ke', 'Fase', 'Nilai', 'Benar', 'Total soal', 'Waktu aktif', 'Selesai (WITA)', 'Bebas kuota', 'Pembahasan'],
      widths: [28, 18, 12, 14, 16, 10, 10, 12, 16, 24, 13, 14],
      freezeColumns: 2,
      rows: report.students.flatMap((student) => [...student.attempts, ...student.remedial.attempts].map((attempt) => [
        student.name,
        student.class_name || 'Tanpa kelas',
        standalone || attempt.kind === 'remedial' ? 'Remedial' : 'Utama',
        attempt.number,
        attempt.phase,
        attempt.score,
        attempt.correct_count,
        attempt.questions_total,
        formatActiveTime(attempt.active_ms, true),
        attempt.finished_at ? dateCell(attempt.finished_at) : '—',
        attempt.excused ? 'Ya' : 'Tidak',
        attempt.review_available ? 'Tersedia' : 'Belum',
      ])),
    },
    ...(report.runs && report.runs.length > 0
      ? [{
          name: 'Log Aktivitas',
          headers: ['Waktu mulai (WITA)', 'Waktu selesai (WITA)', 'Nama siswa', 'Kelas', 'Jenis', 'Percobaan ke', 'Fase', 'Nilai', 'Benar', 'Total soal', 'Waktu aktif', 'Bebas kuota'],
          widths: [24, 24, 28, 18, 12, 14, 18, 10, 10, 12, 16, 13],
          freezeColumns: 3,
          rows: report.runs.map((run) => [
            dateCell(run.started_at),
            run.finished_at ? dateCell(run.finished_at) : '—',
            run.name,
            run.class_name || 'Tanpa kelas',
            run.kind === 'remedial' ? 'Remedial' : 'Utama',
            run.attempt_number,
            ASSESSMENT_PHASE_LABELS[run.phase] ?? run.phase,
            run.score,
            run.correct_count,
            run.questions_total,
            run.active_ms != null ? formatActiveTime(run.active_ms, true) : '—',
            run.excused ? 'Ya' : 'Tidak',
          ]),
        }]
      : []),
  ]
  return createWorkbook(sheets, report.pack.title, subtitle)
}
