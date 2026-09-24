import { useEffect, useRef } from 'react'
import type Phaser from 'phaser'
import type { MatchPhase } from './mock-match'
import { TEAM_MASCOTS } from './mascots'

export type ArenaPhase = MatchPhase | 'paused'
type ArenaUpdate = { pullPosition: number; phase: ArenaPhase }

// Production CSP intentionally disallows blob: images. Phaser's default XHR
// image loader creates blob URLs, so use same-origin HTML images instead.
export const WORD_PULL_PHASER_LOADER_CONFIG = { imageLoadType: 'HTMLImageElement' } as const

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
        private starContainer?: Phaser.GameObjects.Container
        private starRay?: Phaser.GameObjects.Text
        private statusText?: Phaser.GameObjects.Text
        private victoryBanner?: Phaser.GameObjects.Container
        private auroraMascot?: Phaser.GameObjects.Image
        private solarMascot?: Phaser.GameObjects.Image
        private auroraPlatform?: Phaser.GameObjects.Ellipse
        private solarPlatform?: Phaser.GameObjects.Ellipse
        private auroraRibbon?: Phaser.GameObjects.Graphics
        private solarRibbon?: Phaser.GameObjects.Graphics
        private trackNodes: Array<{ circle: Phaser.GameObjects.Arc; glow: Phaser.GameObjects.Arc; pos: number }> = []
        private particles?: Phaser.GameObjects.Graphics
        private currentPull = 0
        private targetStarX = 480
        private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        private ribbonPulseTimer = 0

        constructor() {
          super('word-pull-arena')
        }

        preload() {
          this.load.image('aurora-guardian', TEAM_MASCOTS.aurora.src)
          this.load.image('solar-guardian', TEAM_MASCOTS.solar.src)
        }

        create() {
          sceneRef.current = this
          const bg = this.add.graphics()

          // Arena Frame Background
          bg.fillGradientStyle(0x0a0f30, 0x0a0f30, 0x121742, 0x121742, 0.98)
          bg.fillRoundedRect(0, 0, 960, 360, 24)
          bg.lineStyle(1.5, 0x4a4388, 0.6)
          bg.strokeRoundedRect(1, 1, 958, 358, 24)

          // Center Ambient Cosmic Rings (centered at Y=216, radius=115 -> completely inside 360px height)
          this.add.circle(480, 216, 115, 0x3d3090, 0.16)
          this.add.circle(480, 216, 64, 0x604fd6, 0.12)

          // Starfield Dots (Cosmic Dust)
          for (let i = 0; i < 36; i++) {
            const px = Phaser.Math.Between(30, 930)
            const py = Phaser.Math.Between(20, 330)
            const alpha = Phaser.Math.FloatBetween(0.2, 0.7)
            const dot = this.add.circle(px, py, Phaser.Math.Between(1, 2), 0xffffff, alpha)
            if (!this.reducedMotion && i % 3 === 0) {
              this.tweens.add({
                targets: dot,
                alpha: 0.1,
                duration: Phaser.Math.Between(1200, 2500),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 1500),
              })
            }
          }

          // Team Labels (Top Left & Top Right)
          const auroraLabel = this.add.text(56, 32, '✦ TIM AURORA', {
            color: '#65e8ff',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: '18px',
            fontStyle: '900',
            stroke: '#163352',
            strokeThickness: 3,
          })
          const solarLabel = this.add.text(904, 32, 'TIM SOLAR ✦', {
            color: '#ffd666',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: '18px',
            fontStyle: '900',
            stroke: '#4a2f0e',
            strokeThickness: 3,
          }).setOrigin(1, 0)

          if (!this.reducedMotion) {
            this.tweens.add({ targets: auroraLabel, alpha: 0.85, yoyo: true, repeat: -1, duration: 1500 })
            this.tweens.add({ targets: solarLabel, alpha: 0.85, yoyo: true, repeat: -1, duration: 1600 })
          }

          // Mascot Platforms (Glowing Ellipses under paws)
          this.auroraPlatform = this.add.ellipse(135, 268, 120, 32, 0x39dff2, 0.28)
          this.solarPlatform = this.add.ellipse(825, 268, 120, 32, 0xffb62e, 0.28)

          if (!this.reducedMotion) {
            this.tweens.add({ targets: this.auroraPlatform, scaleX: 1.15, alpha: 0.45, yoyo: true, repeat: -1, duration: 1800, ease: 'Sine.easeInOut' })
            this.tweens.add({ targets: this.solarPlatform, scaleX: 1.15, alpha: 0.45, yoyo: true, repeat: -1, duration: 1900, ease: 'Sine.easeInOut', delay: 300 })
          }

          // Mascots
          this.auroraMascot = this.add.image(135, 205, 'aurora-guardian').setDisplaySize(130, 138).setOrigin(0.5, 0.72)
          this.solarMascot = this.add.image(825, 205, 'solar-guardian').setDisplaySize(130, 138).setOrigin(0.5, 0.72)

          // Mascot Idle Floating Animations
          if (!this.reducedMotion) {
            this.tweens.add({ targets: this.auroraMascot, y: 197, duration: 2000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
            this.tweens.add({ targets: this.solarMascot, y: 197, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 400 })
          }

          // Baseline Track Beam (Horizontal Y = 216)
          const trackY = 216
          const trackGlow = this.add.graphics()
          trackGlow.lineStyle(6, 0x48427f, 0.3)
          trackGlow.lineBetween(175, trackY, 785, trackY)
          trackGlow.lineStyle(2, 0x6e65b5, 0.7)
          trackGlow.lineBetween(175, trackY, 785, trackY)

          // 11 Track Target Nodes (-5 to +5)
          this.trackNodes = []
          for (let index = -5; index <= 5; index++) {
            const nx = 480 + (index / 5) * 270
            const isCenter = index === 0
            const isAurora = index < 0
            const glowColor = isCenter ? 0xffffff : isAurora ? 0x39dff2 : 0xffb62e
            const ringColor = isCenter ? 0x9388e6 : isAurora ? 0x4a478a : 0x735732

            const nodeGlow = this.add.circle(nx, trackY, isCenter ? 14 : 10, glowColor, 0)
            const nodeCircle = this.add.circle(nx, trackY, isCenter ? 7 : 5, 0x141838)
              .setStrokeStyle(isCenter ? 3 : 2, ringColor)

            this.trackNodes.push({ circle: nodeCircle, glow: nodeGlow, pos: index })
          }

          // Ribbons (Laser Energy Beams)
          this.auroraRibbon = this.add.graphics()
          this.solarRibbon = this.add.graphics()
          this.particles = this.add.graphics()

          // Central Word Star (Container with starburst, rays, and core)
          this.starContainer = this.add.container(480, trackY)

          const starAura = this.add.circle(0, 0, 36, 0xffe27a, 0.22)
          this.starRay = this.add.text(0, 0, '✦', {
            color: '#fff5b8',
            fontSize: '54px',
            fontFamily: 'Arial, sans-serif',
          }).setOrigin(0.5)

          const starCore = this.add.circle(0, 0, 10, 0xffffff, 0.95)

          this.starContainer.add([starAura, this.starRay, starCore])

          if (!this.reducedMotion) {
            this.tweens.add({ targets: starAura, scale: 1.35, alpha: 0.38, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
            this.tweens.add({ targets: this.starRay, angle: 360, duration: 12000, repeat: -1, ease: 'Linear' })
          }

          // Status & Phase Message
          this.statusText = this.add.text(480, 298, 'BERSIAP...', {
            color: '#e4e1fc',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: '15px',
            fontStyle: '700',
            letterSpacing: 1.5,
          }).setOrigin(0.5)

          // Victory Banner (Hidden initially)
          this.victoryBanner = this.add.container(480, 80)
          const vicBg = this.add.graphics()
          vicBg.fillGradientStyle(0xffd700, 0xffa500, 0xff7700, 0xff5500, 1)
          vicBg.fillRoundedRect(-180, -22, 360, 44, 22)
          vicBg.lineStyle(3, 0xffffff, 0.9)
          vicBg.strokeRoundedRect(-180, -22, 360, 44, 22)
          const vicText = this.add.text(0, 0, '★ VICTORY ★', {
            color: '#1a1002',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: '20px',
            fontStyle: '900',
          }).setOrigin(0.5)
          this.victoryBanner.add([vicBg, vicText])
          this.victoryBanner.setVisible(false)

          this.events.on('word-pull:update', this.updateMatch, this)
          this.updateMatch(initialMatchRef.current)
        }

        updateMatch(update: ArenaUpdate) {
          const prevPull = this.currentPull
          this.currentPull = update.pullPosition
          const trackY = 216
          const starX = 480 + (update.pullPosition / 5) * 270
          this.targetStarX = starX

          // Mascot Pull Reaction (Recoil / Lunge when pulled)
          if (!this.reducedMotion && prevPull !== update.pullPosition) {
            if (update.pullPosition < prevPull) {
              // Aurora pulled successfully!
              this.tweens.add({
                targets: this.auroraMascot,
                x: 108,
                angle: -6,
                duration: 220,
                yoyo: true,
                ease: 'Back.easeOut',
              })
              this.tweens.add({
                targets: this.solarMascot,
                x: 800,
                angle: -4,
                duration: 280,
                yoyo: true,
                ease: 'Sine.easeOut',
              })
              this.spawnEnergyBurst(starX, trackY, 0x39dff2)
            } else if (update.pullPosition > prevPull) {
              // Solar pulled successfully!
              this.tweens.add({
                targets: this.solarMascot,
                x: 852,
                angle: 6,
                duration: 220,
                yoyo: true,
                ease: 'Back.easeOut',
              })
              this.tweens.add({
                targets: this.auroraMascot,
                x: 160,
                angle: 4,
                duration: 280,
                yoyo: true,
                ease: 'Sine.easeOut',
              })
              this.spawnEnergyBurst(starX, trackY, 0xffb62e)
            }
          }

          // Star Smooth Movement
          if (this.starContainer) {
            if (this.reducedMotion) {
              this.starContainer.setPosition(starX, trackY)
            } else {
              this.tweens.add({
                targets: this.starContainer,
                x: starX,
                y: trackY,
                duration: 480,
                ease: 'Cubic.easeOut',
              })
            }
          }

          // Update Track Nodes Lighting
          this.trackNodes.forEach(({ circle, glow, pos }) => {
            const isReached = (update.pullPosition < 0 && pos <= 0 && pos >= update.pullPosition)
              || (update.pullPosition > 0 && pos >= 0 && pos <= update.pullPosition)
              || (update.pullPosition === 0 && pos === 0)

            const isCurrent = pos === update.pullPosition
            const color = pos < 0 ? 0x39dff2 : pos > 0 ? 0xffb62e : 0xffffff

            if (isReached) {
              circle.setFillStyle(color, 0.95)
              circle.setStrokeStyle(2, 0xffffff)
              glow.setAlpha(isCurrent ? 0.6 : 0.25)
            } else {
              circle.setFillStyle(0x141838, 1)
              circle.setStrokeStyle(2, pos < 0 ? 0x4a478a : pos > 0 ? 0x735732 : 0x9388e6)
              glow.setAlpha(0)
            }
          })

          // Status & Victory State
          if (update.phase === 'victory') {
            const isAuroraWin = update.pullPosition <= -5
            const winnerName = isAuroraWin ? 'TIM AURORA' : 'TIM SOLAR'
            this.statusText?.setText(`★ ${winnerName} MEMENANGKAN DUEL RASI! ★`)
            this.statusText?.setColor(isAuroraWin ? '#65e8ff' : '#ffd666')
            this.victoryBanner?.setVisible(true)

            if (!this.reducedMotion) {
              const winMascot = isAuroraWin ? this.auroraMascot : this.solarMascot
              const loseMascot = isAuroraWin ? this.solarMascot : this.auroraMascot

              if (winMascot) {
                this.tweens.add({
                  targets: winMascot,
                  y: 165,
                  duration: 380,
                  yoyo: true,
                  repeat: -1,
                  ease: 'Sine.easeOut',
                })
              }
              if (loseMascot) {
                loseMascot.setAlpha(0.65)
                loseMascot.setAngle(isAuroraWin ? 8 : -8)
              }
            }
          } else {
            this.victoryBanner?.setVisible(false)
            if (this.auroraMascot) this.auroraMascot.setAlpha(1)
            if (this.solarMascot) this.solarMascot.setAlpha(1)

            if (update.phase === 'active') {
              this.statusText?.setText('JAWAB SECEPATNYA!')
              this.statusText?.setColor('#70e5a5')
            } else if (update.phase === 'countdown') {
              this.statusText?.setText('BERSIAP-SIAP…')
              this.statusText?.setColor('#ffd666')
            } else if (update.phase === 'paused') {
              this.statusText?.setText('PERTANDINGAN DIJEDA')
              this.statusText?.setColor('#ffaa88')
            } else {
              this.statusText?.setText(update.phase.toUpperCase())
              this.statusText?.setColor('#d8d5ee')
            }
          }

          this.drawRibbons(starX, trackY)
        }

        drawRibbons(starX: number, trackY: number) {
          const aStart = 175
          const sStart = 785

          // Aurora Ribbon (Cyan / Purple Energy Beam)
          this.auroraRibbon?.clear()
          // Outer Glow
          this.auroraRibbon?.lineStyle(10, 0x39dff2, 0.2)
          this.auroraRibbon?.lineBetween(aStart, trackY, starX - 16, trackY)
          // Middle Beam
          this.auroraRibbon?.lineStyle(4, 0x58c6ff, 0.75)
          this.auroraRibbon?.lineBetween(aStart, trackY, starX - 16, trackY)
          // Core Laser
          this.auroraRibbon?.lineStyle(1.5, 0xffffff, 0.95)
          this.auroraRibbon?.lineBetween(aStart, trackY, starX - 16, trackY)

          // Solar Ribbon (Amber / Gold Energy Beam)
          this.solarRibbon?.clear()
          // Outer Glow
          this.solarRibbon?.lineStyle(10, 0xffb62e, 0.2)
          this.solarRibbon?.lineBetween(sStart, trackY, starX + 16, trackY)
          // Middle Beam
          this.solarRibbon?.lineStyle(4, 0xffce54, 0.75)
          this.solarRibbon?.lineBetween(sStart, trackY, starX + 16, trackY)
          // Core Laser
          this.solarRibbon?.lineStyle(1.5, 0xffffff, 0.95)
          this.solarRibbon?.lineBetween(sStart, trackY, starX + 16, trackY)
        }

        spawnEnergyBurst(x: number, y: number, color: number) {
          for (let i = 0; i < 14; i++) {
            const angle = Phaser.Math.FloatBetween(0, Math.PI * 2)
            const speed = Phaser.Math.FloatBetween(40, 140)
            const p = this.add.circle(x, y, Phaser.Math.Between(2, 5), color, 0.9)
            this.tweens.add({
              targets: p,
              x: x + Math.cos(angle) * speed,
              y: y + Math.sin(angle) * speed,
              alpha: 0,
              scale: 0.2,
              duration: Phaser.Math.Between(350, 650),
              ease: 'Quad.easeOut',
              onComplete: () => p.destroy(),
            })
          }
        }

        update(time: number) {
          if (this.reducedMotion) return

          // Continuous Energy Ribbon Flowing Animation
          if (time > this.ribbonPulseTimer) {
            this.ribbonPulseTimer = time + 60
            const trackY = 216
            const starX = this.starContainer?.x ?? this.targetStarX
            this.drawRibbons(starX, trackY)
          }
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
        height: 360,
        transparent: true,
        banner: false,
        audio: { noAudio: true },
        loader: WORD_PULL_PHASER_LOADER_CONFIG,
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
