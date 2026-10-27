import { useCallback, useEffect, useRef, useState } from 'react'

type RecognitionEvent = { resultIndex: number; results: { length: number; [index: number]: { isFinal: boolean; [index: number]: { transcript: string } } } }
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: RecognitionEvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; start(): void; stop(): void; abort(): void }
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
export function useLabSpeech() {
  const [listening, setListening] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState('')
  const recognition = useRef<Recognition | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mounted = useRef(false)
  const audioGeneration = useRef(0)
  const clip = useRef<HTMLAudioElement | null>(null)
  const speechWindow = window as SpeechWindow
  const supported = !!(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition)
  const ttsSupported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  const stopAudio = useCallback(() => {
    audioGeneration.current++
    if (clip.current) {
      clip.current.onended = null; clip.current.onerror = null; clip.current.pause(); clip.current.removeAttribute('src'); clip.current = null
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setPlaying(false)
  }, [])
  const stop = useCallback(() => { recognition.current?.stop() }, [])
  const reset = useCallback(() => {
    recognition.current?.abort(); recognition.current = null
    if (timer.current) clearTimeout(timer.current)
    stopAudio(); setListening(false); setTranscript(''); setError('')
  }, [stopAudio])
  useEffect(() => {
    mounted.current = true
    const cancel = () => { if (document.hidden) { recognition.current?.abort(); stopAudio() } }
    document.addEventListener('visibilitychange', cancel)
    return () => {
      mounted.current = false
      recognition.current?.abort()
      if (timer.current) clearTimeout(timer.current)
      stopAudio()
      document.removeEventListener('visibilitychange', cancel)
    }
  }, [stopAudio])
  const speak = (text: string, slow = false, audioUrl?: string | null) => {
    if (audioUrl?.startsWith('/assets/language-lab/')) {
      recognition.current?.abort(); stopAudio(); setError('')
      const generation = audioGeneration.current
      const audio = new Audio(audioUrl)
      clip.current = audio; audio.playbackRate = slow ? 0.75 : 1
      const fallback = () => { if (mounted.current && generation === audioGeneration.current) speak(text, slow) }
      audio.onended = () => { if (mounted.current && generation === audioGeneration.current) setPlaying(false) }
      audio.onerror = fallback
      setPlaying(true); void audio.play().catch(fallback)
      return
    }
    if (!ttsSupported) { setError('Suara contoh tidak didukung perangkat ini. Gunakan teks bantuan.'); return }
    recognition.current?.abort()
    stopAudio(); setError('')
    const generation = audioGeneration.current
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'; utterance.rate = slow ? 0.7 : 0.9
    const voices = window.speechSynthesis.getVoices()
    utterance.voice = voices.find(v => v.lang === 'en-US') ?? voices.find(v => v.lang.startsWith('en')) ?? null
    utterance.onend = () => { if (mounted.current && generation === audioGeneration.current) setPlaying(false) }
    utterance.onerror = (e) => {
      if (mounted.current && generation === audioGeneration.current) {
        setPlaying(false)
        if (e.error !== 'canceled' && e.error !== 'interrupted') setError('Suara contoh gagal diputar. Coba lagi atau gunakan teks bantuan.')
      }
    }
    setPlaying(true); window.speechSynthesis.speak(utterance)
  }
  const start = () => {
    const Constructor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Constructor || recognition.current || !window.isSecureContext) {
      setError('Pengenalan suara belum tersedia. Buka melalui HTTPS atau gunakan latihan ketik.'); return
    }
    stopAudio(); setError(''); setTranscript('')
    const instance = new Constructor()
    recognition.current = instance
    instance.lang = 'en-US'; instance.continuous = false; instance.interimResults = true
    instance.onresult = (event) => {
      if (!mounted.current || recognition.current !== instance) return
      let value = ''
      for (let i = 0; i < event.results.length; i++) value += event.results[i][0].transcript + ' '
      setTranscript(value.trim())
    }
    instance.onerror = (event) => {
      if (!mounted.current || recognition.current !== instance) return
      const messages: Record<string, string> = {
        'not-allowed': 'Izin mikrofon belum diberikan. Izinkan mikrofon atau gunakan latihan ketik.',
        'audio-capture': 'Mikrofon tidak ditemukan. Periksa perangkat atau gunakan latihan ketik.',
        'network': 'Pengenalan suara memerlukan koneksi. Coba lagi atau gunakan latihan ketik.',
        'no-speech': 'Suara belum terdeteksi. Dekatkan mikrofon lalu coba lagi.',
      }
      if (event.error !== 'aborted') setError(messages[event.error] ?? 'Suara belum dapat dikenali. Coba lagi atau gunakan latihan ketik.')
    }
    instance.onend = () => {
      if (recognition.current !== instance) return
      recognition.current = null
      if (timer.current) clearTimeout(timer.current)
      if (mounted.current) setListening(false)
    }
    try {
      instance.start(); setListening(true)
      timer.current = setTimeout(() => instance.stop(), 20_000)
    } catch {
      recognition.current = null; setListening(false); setError('Mikrofon belum dapat dimulai. Coba lagi atau gunakan latihan ketik.')
    }
  }
  return { supported, ttsSupported, listening, playing, transcript, error, start, stop, reset, speak, stopAudio }
}
