interface BrandLogoProps {
  variant?: 'horizontal' | 'icon' | 'mark'
  tone?: 'dark' | 'light'
  className?: string
  alt?: string
}

export function BrandLogo({
  variant = 'horizontal',
  tone = 'light',
  className = 'h-9 w-auto',
  alt = '反基米 AntiGemini',
}: BrandLogoProps) {
  const src =
    variant === 'icon'
      ? '/brand/app-icon.svg'
      : variant === 'mark'
        ? '/brand/mark-color.svg'
        : tone === 'dark'
          ? '/brand/logo-horizontal-dark.svg'
          : '/brand/logo-horizontal-light.svg'

  return (
    <img
      src={src}
      alt={alt}
      className={`select-none ${className}`}
      draggable={false}
    />
  )
}
