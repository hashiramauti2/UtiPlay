type Props = {
  variant?: 'landscape' | 'stacked' | 'icon'
  className?: string
  linked?: boolean
}

export function Brand({ variant = 'landscape', className = '', linked = true }: Props) {
  const image = <img className={`brand-image brand-image-${variant}`} src={`/assets/brand/utiplay-${variant}.png`} alt="UtiPlay — Learning Arcade" width={variant === 'landscape' ? 640 : variant === 'stacked' ? 384 : 192} height={variant === 'landscape' ? 198 : variant === 'stacked' ? 384 : 192} decoding="async" />
  return linked
    ? <a className={`brand-link ${className}`} href="/" aria-label="UtiPlay beranda">{image}</a>
    : <span className={`brand-link ${className}`}>{image}</span>
}
