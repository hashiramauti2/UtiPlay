import { useState } from 'react'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'

export function BattleGuide() {
  const [open, setOpen] = useState(false)
  return <>
    <div className="battle-help">
      <p>Main dengan teman? Pilih <strong>Buat Battle private</strong> lalu bagikan PIN.</p>
      <button type="button" className="ui-button" onClick={() => setOpen(true)}><Icon name="help" />Panduan Battle</button>
    </div>
    {open && <GameDialog title="Panduan Battle" onClose={() => setOpen(false)}>
      <div className="battle-guide">
        <section><h3>1. Room private · main dengan teman</h3><ol>
          <li>Pembuat room memilih paket soal di bagian <strong>Buat tantangan</strong>, lalu menekan <strong>Buat Battle private</strong>.</li>
          <li>Bagikan PIN, QR, atau tautan room kepada teman.</li>
          <li>Teman masuk dengan akun sendiri, lalu mengisi PIN di <strong>Masuk dengan PIN</strong> dan menekan <strong>Gabung Battle</strong>. QR atau tautan juga bisa dipakai.</li>
        </ol></section>
        <section><h3>2. Cari lawan otomatis</h3><ol>
          <li>Kedua pemain memilih <strong>paket soal dan tingkat tantangan yang sama</strong> di bagian Battle publik.</li>
          <li>Keduanya menekan <strong>Cari lawan otomatis</strong>. Sistem memasangkan pemain pada versi paket yang sama.</li>
          <li>Tunggu sampai lawan ditemukan. Room pencarian otomatis tidak menerima pemain lewat PIN. Untuk mengundang teman lewat PIN, batalkan pencarian lalu buat Battle private.</li>
        </ol></section>
        <section><h3>3. Pasang tantangan terbuka</h3><p>Pilih paket dan tingkat, lalu tekan <strong>Pasang tantangan</strong>. Pemain lain memilih <strong>Terima tantangan</strong> pada daftar tantangan terbuka.</p></section>
        <section><h3>Setelah bertemu lawan</h3><p>Kedua pemain menekan <strong>Saya siap</strong>, lalu hitung mundur 3 detik dimulai. Pembahasan langsung terbuka saat keduanya sudah menjawab, atau saat waktu soal habis. Setelah pembahasan 3 detik, soal berikutnya muncul otomatis.</p></section>
      </div>
    </GameDialog>}
  </>
}
