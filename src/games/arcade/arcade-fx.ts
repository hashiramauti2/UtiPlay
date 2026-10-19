import confetti from 'canvas-confetti'

export function fireArcadeConfetti(type: 'round' | 'streak' | 'finish' = 'round') {
  if (type === 'finish') {
    confetti({
      particleCount: 120,
      spread: 100,
      origin: { y: 0.5 },
      colors: ['#00E676', '#FFD32A', '#FF4757', '#1E90FF', '#9B51E0', '#FF6B6B'],
    })
  } else if (type === 'streak') {
    confetti({
      particleCount: 80,
      spread: 75,
      origin: { y: 0.65 },
      colors: ['#FFD32A', '#FFA502', '#FF4757', '#00E676'],
    })
  } else {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
      colors: ['#00E676', '#1E90FF', '#FFD32A'],
    })
  }
}
