type Props = {
  variant?: 'landscape' | 'stacked' | 'icon' | 'mark'
  className?: string
  linked?: boolean
}

const BRAND_METRICS: Record<NonNullable<Props['variant']>, { width: number; height: number }> = {
  landscape: { width: 640, height: 198 },
  stacked: { width: 384, height: 384 },
  icon: { width: 192, height: 192 },
  mark: { width: 256, height: 256 },
}

export function Brand({ variant = 'landscape', className = '', linked = true }: Props) {
  const metrics = BRAND_METRICS[variant]
  const image = (
    <img
      className={`brand-image brand-image-${variant}`}
      src={`/assets/brand/utiplay-${variant}.png`}
      alt="UtiPlay — Learning Arcade"
      width={metrics.width}
      height={metrics.height}
      decoding="async"
    />
  )
  return linked
    ? <a className={`brand-link ${className}`} href="/" aria-label="UtiPlay beranda">{image}</a>
    : <span className={`brand-link ${className}`}>{image}</span>
}
