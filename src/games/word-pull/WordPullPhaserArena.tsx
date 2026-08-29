import { useEffect, useRef } from 'react'
import type Phaser from 'phaser'
import type { MatchPhase } from './mock-match'
import { TEAM_MASCOTS } from './mascots'

export type ArenaPhase = MatchPhase | 'paused'
type ArenaUpdate = { pullPosition: number; phase: ArenaPhase }

export function WordPullPhaserArena({ pullPosition, phase }: ArenaUpdate) {
  const containerRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const sceneRef = useRef<Phaser.Scene | null>(null)
  const initialMatchRef = useRef({ pullPosition, phase })

  useEffect(() => {
    let cancelled = false

    void import('phaser').then(({ default: Phaser }) => {
      if (cancelled || !containerRef.current) return

      class WordPullScene extends Phaser.Scene {
        private star?: Phaser.GameObjects.Text
        private status?: Phaser.GameObjects.Text
        private auroraRibbon?: Phaser.GameObjects.Graphics
        private solarRibbon?: Phaser.GameObjects.Graphics
        private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

        constructor() {
          super('word-pull-arena')
        }

        preload() {
          this.load.image('aurora-guardian', TEAM_MASCOTS.aurora.src)
          this.load.image('solar-guardian', TEAM_MASCOTS.solar.src)
        }

        create() {
          sceneRef.current = this
          this.add.rectangle(480, 160, 936, 296, 0x11183d, 0.72).setStrokeStyle(2, 0x4e4a86, 0.9)
          this.add.circle(480, 142, 118, 0x4336a1, 0.12)
          this.add.text(52, 32, 'HOST ARENA · PHASER 2D · MVP', { color: '#a9a1ff', fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold' })
          this.add.text(52, 70, 'AURORA', { color: '#b7aaff', fontFamily: 'Arial', fontSize: '18px', fontStyle: 'bold' })
          this.add.text(810, 70, 'SOLAR', { color: '#ffcf72', fontFamily: 'Arial', fontSize: '18px', fontStyle: 'bold' })
          const aurora = this.add.image(118, 170, 'aurora-guardian').setDisplaySize(112, 122).setOrigin(0.5, 0.72)
          const solar = this.add.image(842, 170, 'solar-guardian').setDisplaySize(112, 122).setOrigin(0.5, 0.72)
          aurora.setName('aurora-cosmic-guardian')
          solar.setName('solar-cosmic-guardian')
          this.auroraRibbon = this.add.graphics()
          this.solarRibbon = this.add.graphics()
          this.add.line(0, 0, 120, 210, 840, 210, 0x6b659e, 0.42).setLineWidth(2)
          for (let index = 0; index <= 10; index += 1) this.add.circle(120 + index * 72, 210, 7, 0x27265f).setStrokeStyle(2, 0x8c84ee)
          this.star = this.add.text(480, 176, '✦', { color: '#fff4b5', fontFamily: 'Arial', fontSize: '68px', shadow: { color: '#ffd966', blur: 22, fill: true } }).setOrigin(0.5)
          this.status = this.add.text(480, 282, 'MOCK MATCH READY', { color: '#d8d5ee', fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold' }).setOrigin(0.5)
          if (!this.reducedMotion && this.star) this.tweens.add({ targets: this.star, scale: 1.12, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
          this.events.on('word-pull:update', this.updateMatch, this)
          this.updateMatch(initialMatchRef.current)
        }

        updateMatch(update: ArenaUpdate) {
          const starX = 480 + (update.pullPosition / 5) * 360
          if (this.star) {
            if (this.reducedMotion) this.star.setX(starX)
            else this.tweens.add({ targets: this.star, x: starX, duration: 420, ease: 'Cubic.easeOut' })
          }
          this.drawRibbons(starX)
          this.status?.setText(update.phase === 'active' ? 'JAWAB SECEPATNYA' : update.phase.toUpperCase())
        }

        drawRibbons(starX: number) {
          this.auroraRibbon?.clear().lineStyle(8, 0x39dff2, 0.28).beginPath().moveTo(150, 196).lineTo(starX - 22, 208).strokePath().lineStyle(3, 0x9d8cff, 0.92).beginPath().moveTo(150, 196).lineTo(starX - 22, 208).strokePath()
          this.solarRibbon?.clear().lineStyle(8, 0xffb62e, 0.28).beginPath().moveTo(810, 196).lineTo(starX + 22, 208).strokePath().lineStyle(3, 0xffd979, 0.92).beginPath().moveTo(810, 196).lineTo(starX + 22, 208).strokePath()
        }

        shutdown() {
          this.events.off('word-pull:update', this.updateMatch, this)
          if (sceneRef.current === this) sceneRef.current = null
        }
      }

      gameRef.current = new Phaser.Game({
        type: Phaser.AUTO,
        parent: containerRef.current,
        width: 960,
        height: 320,
        transparent: true,
        banner: false,
        audio: { noAudio: true },
        scene: WordPullScene,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      })
    })

    return () => {
      cancelled = true
      gameRef.current?.destroy(true)
      gameRef.current = null
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.events.emit('word-pull:update', { pullPosition, phase } satisfies ArenaUpdate)
  }, [phase, pullPosition])

  return <div ref={containerRef} className="phaser-arena" data-testid="phaser-arena" aria-label="Phaser Host Arena" />
}
