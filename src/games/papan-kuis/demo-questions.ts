export type Difficulty = 'easy' | 'medium' | 'hard'

export type DemoQuestion = {
  prompt: string
  choices: readonly string[]
  answer: number
  difficulty?: Difficulty
  seconds?: number
  topic?: string
}

const generalKnowledge: DemoQuestion[] = [
  { prompt: 'Planet manakah yang dikenal sebagai Planet Merah?', choices: ['Bumi', 'Venus', 'Mars', 'Saturnus'], answer: 2, difficulty: 'easy', topic: 'IPA' },
  { prompt: 'Bagian tumbuhan manakah yang terutama menyerap air dari tanah?', choices: ['Akar', 'Bunga', 'Daun', 'Buah'], answer: 0, difficulty: 'easy', topic: 'IPA' },
  { prompt: 'Air yang berubah menjadi uap mengalami proses apa?', choices: ['Membeku', 'Mencair', 'Mengembun', 'Menguap'], answer: 3, difficulty: 'easy', topic: 'IPA' },
  { prompt: 'Berapakah jumlah sisi segi enam?', choices: ['Lima', 'Enam', 'Tujuh', 'Delapan'], answer: 1, difficulty: 'easy', topic: 'Matematika' },
  { prompt: 'Hewan manakah yang bernapas dengan insang saat dewasa?', choices: ['Paus', 'Lumba-lumba', 'Ikan mas', 'Penyu'], answer: 2, difficulty: 'medium', topic: 'IPA' },
  { prompt: 'Organ manakah yang memompa darah ke seluruh tubuh?', choices: ['Paru-paru', 'Jantung', 'Lambung', 'Hati'], answer: 1, difficulty: 'easy', topic: 'IPA' },
  { prompt: 'Alat apa yang digunakan untuk mengukur suhu?', choices: ['Termometer', 'Kompas', 'Timbangan', 'Penggaris'], answer: 0, difficulty: 'easy', topic: 'IPA' },
  { prompt: 'Berapa menit dalam dua jam?', choices: ['60', '90', '100', '120'], answer: 3, difficulty: 'easy', topic: 'Matematika' },
  { prompt: 'Benda langit apa yang merupakan satelit alami Bumi?', choices: ['Bulan', 'Matahari', 'Merkurius', 'Jupiter'], answer: 0, difficulty: 'easy', topic: 'IPA' },
  { prompt: 'Apa nama fase ketika Bulan tampak bulat penuh dari Bumi?', choices: ['Bulan baru', 'Bulan sabit', 'Bulan purnama', 'Bulan separuh'], answer: 2, difficulty: 'medium', topic: 'IPA' },
  { prompt: 'Sumber energi apa yang dimanfaatkan panel surya?', choices: ['Angin', 'Cahaya matahari', 'Gelombang laut', 'Panas bumi'], answer: 1, difficulty: 'medium', topic: 'IPA' },
  { prompt: 'Berapa derajat besar sudut siku-siku?', choices: ['30°', '45°', '60°', '90°'], answer: 3, difficulty: 'medium', topic: 'Matematika' },
  { prompt: 'Kata manakah yang baku dalam bahasa Indonesia?', choices: ['Risiko', 'Resiko', 'Riziko', 'Resikho'], answer: 0, difficulty: 'hard', topic: 'Bahasa Indonesia' },
  { prompt: 'Benda manakah yang termasuk penghantar listrik yang baik?', choices: ['Karet', 'Kaca', 'Tembaga', 'Kayu kering'], answer: 2, difficulty: 'medium', topic: 'IPA' },
  { prompt: 'Proses apakah yang digunakan tumbuhan hijau untuk membuat makanannya?', choices: ['Metamorfosis', 'Fotosintesis', 'Fermentasi', 'Pengembunan'], answer: 1, difficulty: 'medium', topic: 'IPA' },
  { prompt: 'Gas manakah yang diperlukan tubuh manusia untuk bernapas?', choices: ['Helium', 'Oksigen', 'Neon', 'Hidrogen'], answer: 1, difficulty: 'easy', topic: 'IPA' },
  { prompt: 'Mana penulisan bilangan Romawi yang benar untuk angka sembilan?', choices: ['IX', 'XI', 'VI', 'IV'], answer: 0, difficulty: 'hard', topic: 'Matematika' },
  { prompt: 'Pecahan manakah yang senilai dengan 0,5?', choices: ['¼', '⅓', '¾', '½'], answer: 3, difficulty: 'medium', topic: 'Matematika' },
  { prompt: 'Arah mata angin mana yang berlawanan dengan tenggara?', choices: ['Barat laut', 'Barat daya', 'Timur laut', 'Selatan'], answer: 0, difficulty: 'hard', topic: 'IPS' },
  { prompt: 'Apa nama garis khayal yang membagi Bumi menjadi belahan utara dan selatan?', choices: ['Garis bujur', 'Garis pantai', 'Khatulistiwa', 'Garis balik utara'], answer: 2, difficulty: 'hard', topic: 'IPS' },
]

const calculations: DemoQuestion[] = Array.from({ length: 30 }, (_, index) => {
  const rows = 4 + (index % 6)
  const seats = 3 + Math.floor(index / 6)
  const total = rows * seats
  const choices = [total - rows, total + 1, total + rows].map(String)
  const answer = index % 4
  choices.splice(answer, 0, String(total))
  const difficulty: Difficulty = index >= 18 ? 'hard' : index >= 8 ? 'medium' : 'easy'
  return {
    prompt: `Ada ${rows} baris kursi. Setiap baris berisi ${seats} kursi. Berapa jumlah seluruh kursi?`,
    choices,
    answer,
    difficulty,
    topic: 'Matematika',
  }
})

export const demoQuestions: readonly DemoQuestion[] = [...generalKnowledge, ...calculations]
